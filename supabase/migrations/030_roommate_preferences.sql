BEGIN;

-- ============================================================
-- ASOGLI HALL ROOM ALLOCATION
-- 030_roommate_preferences.sql
--
-- Student roommate preferences and mutual matching
-- ============================================================

-- ============================================================
-- ENUMS
-- ============================================================

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type
        WHERE typname = 'roommate_preference_status'
    ) THEN
        CREATE TYPE public.roommate_preference_status AS ENUM (
            'pending',
            'matched',
            'declined',
            'cancelled'
        );
    END IF;
END
$$;


-- ============================================================
-- TABLE
--
-- One row per directed preference. A pair is "matched" when
-- both students have declared a preference for each other.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.roommate_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    student_id UUID NOT NULL
        REFERENCES public.students(id)
        ON DELETE CASCADE,

    preferred_student_id UUID NOT NULL
        REFERENCES public.students(id)
        ON DELETE CASCADE,

    note TEXT
        CHECK (note IS NULL OR char_length(btrim(note)) <= 280),

    status public.roommate_preference_status
        NOT NULL DEFAULT 'pending',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT roommate_preferences_no_self
        CHECK (student_id <> preferred_student_id),

    CONSTRAINT roommate_preferences_unique
        UNIQUE (student_id, preferred_student_id)
);


-- ============================================================
-- INDEXES
-- ============================================================

CREATE INDEX IF NOT EXISTS roommate_preferences_student_idx
    ON public.roommate_preferences(student_id);

CREATE INDEX IF NOT EXISTS roommate_preferences_preferred_idx
    ON public.roommate_preferences(preferred_student_id);

CREATE INDEX IF NOT EXISTS roommate_preferences_status_idx
    ON public.roommate_preferences(status);


-- ============================================================
-- UPDATED_AT
-- ============================================================

CREATE OR REPLACE FUNCTION public.touch_roommate_preference()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS roommate_preferences_updated_at_trigger
    ON public.roommate_preferences;

CREATE TRIGGER roommate_preferences_updated_at_trigger
    BEFORE UPDATE ON public.roommate_preferences
    FOR EACH ROW
    EXECUTE FUNCTION public.touch_roommate_preference();


-- ============================================================
-- HELPER: resolve the authenticated student
-- ============================================================

CREATE OR REPLACE FUNCTION public.current_student_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT s.id
    FROM public.students s
    WHERE s.user_id = auth.uid()
      AND s.is_active = TRUE
    LIMIT 1;
$$;


-- ============================================================
-- HELPER: is there a mutual (matched) preference between two
-- students? Used to keep both rows in sync.
-- ============================================================

CREATE OR REPLACE FUNCTION public.roommates_are_mutual(
    p_a UUID,
    p_b UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.roommate_preferences
        WHERE student_id = p_a
          AND preferred_student_id = p_b
          AND status IN ('pending', 'matched')
    )
    AND EXISTS (
        SELECT 1
        FROM public.roommate_preferences
        WHERE student_id = p_b
          AND preferred_student_id = p_a
          AND status IN ('pending', 'matched')
    );
$$;


-- ============================================================
-- STUDENT: SEARCH CANDIDATE ROOMMATES
--
-- Limited to active, eligible students. Excludes self and
-- anyone already allocated to a full room with the searcher.
-- ============================================================

CREATE OR REPLACE FUNCTION public.search_roommate_candidates(
    p_query TEXT
)
RETURNS TABLE (
    student_id UUID,
    student_number TEXT,
    student_name TEXT,
    level TEXT,
    programme TEXT,
    gender public.gender_type,
    is_allocated BOOLEAN,
    is_already_preferred BOOLEAN,
    prefers_me BOOLEAN
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_self UUID;
    v_query TEXT := btrim(COALESCE(p_query, ''));
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    v_self := public.current_student_id();

    IF v_self IS NULL THEN
        RAISE EXCEPTION 'Active student account not found';
    END IF;

    IF char_length(v_query) < 2 THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT
        s.id,
        s.student_id,
        s.student_name,
        s.level::TEXT,
        s.programme,
        s.gender,
        EXISTS (
            SELECT 1
            FROM public.allocations a
            WHERE a.student_id = s.id
              AND a.status = 'active'
        ),
        EXISTS (
            SELECT 1
            FROM public.roommate_preferences rp
            WHERE rp.student_id = v_self
              AND rp.preferred_student_id = s.id
              AND rp.status IN ('pending', 'matched')
        ),
        EXISTS (
            SELECT 1
            FROM public.roommate_preferences rp
            WHERE rp.student_id = s.id
              AND rp.preferred_student_id = v_self
              AND rp.status IN ('pending', 'matched')
        )
    FROM public.students s
    WHERE s.id <> v_self
      AND s.is_active = TRUE
      AND s.eligible = TRUE
      AND (
          s.student_id ILIKE '%' || v_query || '%'
          OR s.student_name ILIKE '%' || v_query || '%'
          OR s.programme ILIKE '%' || v_query || '%'
      )
    ORDER BY
        CASE WHEN s.student_id ILIKE v_query || '%' THEN 0 ELSE 1 END,
        s.student_name
    LIMIT 20;

END;
$$;


-- ============================================================
-- STUDENT: SET / UPDATE A PREFERENCE
--
-- Upserts the directed preference and then reconciles both
-- sides so a mutual declaration immediately becomes 'matched'.
-- ============================================================

CREATE OR REPLACE FUNCTION public.set_roommate_preference(
    p_preferred_student_id UUID,
    p_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_self UUID;
    v_self_gender public.gender_type;
    v_preferred public.students%ROWTYPE;
    v_mutual BOOLEAN;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    v_self := public.current_student_id();

    IF v_self IS NULL THEN
        RAISE EXCEPTION 'Active student account not found';
    END IF;

    IF p_preferred_student_id IS NULL THEN
        RAISE EXCEPTION 'A preferred student is required';
    END IF;

    IF p_preferred_student_id = v_self THEN
        RAISE EXCEPTION 'You cannot list yourself as a roommate';
    END IF;

    IF p_note IS NOT NULL AND char_length(btrim(p_note)) > 280 THEN
        RAISE EXCEPTION 'Note is too long';
    END IF;

    SELECT s.* INTO v_preferred
    FROM public.students s
    WHERE s.id = p_preferred_student_id
      AND s.is_active = TRUE
      AND s.eligible = TRUE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Student not found';
    END IF;

    -- Gender rules must still be respected for the pairing.
    SELECT gender INTO v_self_gender
    FROM public.students
    WHERE id = v_self;

    IF v_self_gender IS NOT NULL
       AND v_preferred.gender IS NOT NULL
       AND v_self_gender <> v_preferred.gender THEN
        RAISE EXCEPTION 'Roommate must be the same gender';
    END IF;

    INSERT INTO public.roommate_preferences (
        student_id,
        preferred_student_id,
        note,
        status
    )
    VALUES (
        v_self,
        p_preferred_student_id,
        NULLIF(btrim(p_note), ''),
        'pending'
    )
    ON CONFLICT (student_id, preferred_student_id)
    DO UPDATE SET
        note = EXCLUDED.note,
        status = 'pending',
        updated_at = NOW();

    v_mutual := public.roommates_are_mutual(
        v_self,
        p_preferred_student_id
    );

    IF v_mutual THEN
        UPDATE public.roommate_preferences
        SET status = 'matched',
            updated_at = NOW()
        WHERE (student_id = v_self AND preferred_student_id = p_preferred_student_id)
           OR (student_id = p_preferred_student_id AND preferred_student_id = v_self);
    END IF;

    PERFORM public.write_audit_log(
        'roommate_preference_set',
        'roommate_preference',
        v_self,
        jsonb_build_object('preferred_student_id', p_preferred_student_id),
        jsonb_build_object('mutual', v_mutual)
    );

    RETURN jsonb_build_object(
        'success', TRUE,
        'mutual', v_mutual,
        'status', CASE WHEN v_mutual THEN 'matched' ELSE 'pending' END
    );

END;
$$;


-- ============================================================
-- STUDENT: REMOVE A PREFERENCE
--
-- Removes both directions if they are mutual.
-- ============================================================

CREATE OR REPLACE FUNCTION public.clear_roommate_preference(
    p_preferred_student_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_self UUID;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    v_self := public.current_student_id();

    IF v_self IS NULL THEN
        RAISE EXCEPTION 'Active student account not found';
    END IF;

    DELETE FROM public.roommate_preferences
    WHERE student_id = v_self
      AND preferred_student_id = p_preferred_student_id
      AND status <> 'matched';

    DELETE FROM public.roommate_preferences
    WHERE student_id = v_self
      AND preferred_student_id = p_preferred_student_id
      AND status = 'matched';

    RETURN TRUE;

END;
$$;


-- ============================================================
-- STUDENT: VIEW MY PREFERENCES
--
-- Includes incoming preferences so a student can see when
-- someone has listed them.
-- ============================================================

CREATE OR REPLACE FUNCTION public.my_roommate_preferences()
RETURNS TABLE (
    preference_id UUID,
    direction TEXT,
    student_id UUID,
    student_number TEXT,
    student_name TEXT,
    level TEXT,
    programme TEXT,
    gender public.gender_type,
    note TEXT,
    status public.roommate_preference_status,
    is_mutual BOOLEAN,
    roommate_allocation_id UUID,
    roommate_block_code TEXT,
    roommate_room_number TEXT,
    roommate_bed_number INTEGER,
    created_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    WITH self AS (
        SELECT public.current_student_id() AS id
    )
    SELECT
        rp.id,
        CASE WHEN rp.student_id = (SELECT id FROM self)
             THEN 'outgoing' ELSE 'incoming' END::TEXT,
        s.id,
        s.student_id,
        s.student_name,
        s.level::TEXT,
        s.programme,
        s.gender,
        rp.note,
        CASE
            WHEN public.roommates_are_mutual(rp.student_id, rp.preferred_student_id)
            THEN 'matched'::public.roommate_preference_status
            ELSE rp.status
        END,
        public.roommates_are_mutual(rp.student_id, rp.preferred_student_id),
        a.id,
        bl.code,
        r.room_number,
        b.bed_number,
        rp.created_at
    FROM public.roommate_preferences rp
    JOIN public.students s
        ON s.id = rp.preferred_student_id
    LEFT JOIN public.allocations a
        ON a.student_id = s.id
       AND a.status = 'active'
    LEFT JOIN public.beds b
        ON b.id = a.bed_id
    LEFT JOIN public.rooms r
        ON r.id = b.room_id
    LEFT JOIN public.blocks bl
        ON bl.id = r.block_id
    WHERE rp.student_id = (SELECT id FROM self)
       OR rp.preferred_student_id = (SELECT id FROM self)
    ORDER BY
        CASE
            WHEN public.roommates_are_mutual(rp.student_id, rp.preferred_student_id)
            THEN 0 ELSE 1
        END,
        rp.created_at DESC;
$$;


-- ============================================================
-- STUDENT: SUGGESTED BEDS
--
-- Available beds in rooms that already host a mutual match, so
-- matched students are steered toward the same room.
-- ============================================================

CREATE OR REPLACE FUNCTION public.roommate_suggested_beds()
RETURNS TABLE (
    bed_id UUID,
    bed_number INTEGER,
    room_id UUID,
    room_code TEXT,
    block_code TEXT,
    block_name TEXT,
    floor TEXT,
    matched_roommate TEXT,
    reason TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    WITH self AS (
        SELECT public.current_student_id() AS id
    ),
    matches AS (
        SELECT DISTINCT
            CASE
                WHEN rp.student_id = (SELECT id FROM self)
                THEN rp.preferred_student_id
                ELSE rp.student_id
            END AS roommate_id
        FROM public.roommate_preferences rp
        WHERE public.roommates_are_mutual(rp.student_id, rp.preferred_student_id)
          AND (rp.student_id = (SELECT id FROM self)
               OR rp.preferred_student_id = (SELECT id FROM self))
    ),
    roommate_rooms AS (
        SELECT
            m.roommate_id,
            s.student_name,
            bl.code AS block_code,
            r.id AS room_id,
            r.room_code,
            r.floor
        FROM matches m
        JOIN public.students s ON s.id = m.roommate_id
        JOIN public.allocations a
            ON a.student_id = m.roommate_id
           AND a.status = 'active'
        JOIN public.beds b ON b.id = a.bed_id
        JOIN public.rooms r ON r.id = b.room_id
        JOIN public.blocks bl ON bl.id = r.block_id
    )
    SELECT
        b.id,
        b.bed_number,
        r.id,
        r.room_code,
        rr.block_code,
        bl.name,
        r.floor,
        rr.student_name,
        'Room of your matched roommate'
    FROM roommate_rooms rr
    JOIN public.rooms r
        ON r.id = rr.room_id
    JOIN public.blocks bl
        ON bl.id = r.block_id
    JOIN public.beds b
        ON b.room_id = r.id
    WHERE b.status = 'available'
    ORDER BY rr.block_code, r.room_code, b.bed_number;
$$;


-- ============================================================
-- ADMIN: ROOMMATE PAIRING OVERVIEW
-- ============================================================

CREATE OR REPLACE FUNCTION public.admin_roommate_pairs()
RETURNS TABLE (
    student_a_id UUID,
    student_a_number TEXT,
    student_a_name TEXT,
    student_a_block TEXT,
    student_a_room TEXT,
    student_a_bed INTEGER,
    student_b_id UUID,
    student_b_number TEXT,
    student_b_name TEXT,
    student_b_block TEXT,
    student_b_room TEXT,
    student_b_bed INTEGER,
    is_mutual BOOLEAN,
    is_room_together BOOLEAN,
    created_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    WITH pairs AS (
        SELECT DISTINCT
            LEAST(rp.student_id, rp.preferred_student_id) AS a_id,
            GREATEST(rp.student_id, rp.preferred_student_id) AS b_id,
            MIN(rp.created_at) AS created_at
        FROM public.roommate_preferences rp
        WHERE rp.status IN ('pending', 'matched')
        GROUP BY 1, 2
    )
    SELECT
        a.id,
        a.student_id,
        a.student_name,
        abl.code,
        ar.room_number,
        abed.bed_number,
        b.id,
        b.student_id,
        b.student_name,
        bbl.code,
        br.room_number,
        bbed.bed_number,
        public.roommates_are_mutual(p.a_id, p.b_id),
        COALESCE(abed.room_id, -1) = COALESCE(bbed.room_id, -2),
        p.created_at
    FROM pairs p
    JOIN public.students a ON a.id = p.a_id
    JOIN public.students b ON b.id = p.b_id
    LEFT JOIN public.allocations aa
        ON aa.student_id = a.id AND aa.status = 'active'
    LEFT JOIN public.beds abed ON abed.id = aa.bed_id
    LEFT JOIN public.rooms ar ON ar.id = abed.room_id
    LEFT JOIN public.blocks abl ON abl.id = ar.block_id
    LEFT JOIN public.allocations ba
        ON ba.student_id = b.id AND ba.status = 'active'
    LEFT JOIN public.beds bbed ON bbed.id = ba.bed_id
    LEFT JOIN public.rooms br ON br.id = bbed.room_id
    LEFT JOIN public.blocks bbl ON bbl.id = br.block_id
    ORDER BY
        public.roommates_are_mutual(p.a_id, p.b_id) DESC,
        p.created_at DESC;
$$;


-- ============================================================
-- RLS
-- ============================================================

ALTER TABLE public.roommate_preferences ENABLE ROW LEVEL SECURITY;


-- Students can read only their own preferences.

DROP POLICY IF EXISTS roommate_preferences_select
    ON public.roommate_preferences;

CREATE POLICY roommate_preferences_select
    ON public.roommate_preferences
    FOR SELECT
    TO authenticated
    USING (
        student_id = public.current_student_id()
        OR preferred_student_id = public.current_student_id()
    );


-- Writes go through SECURITY DEFINER RPCs only.

REVOKE INSERT, UPDATE, DELETE
    ON public.roommate_preferences
    FROM authenticated;


-- ============================================================
-- FUNCTION PERMISSIONS
-- ============================================================

REVOKE ALL ON FUNCTION public.current_student_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.roommates_are_mutual(UUID, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.touch_roommate_preference() FROM PUBLIC;

REVOKE ALL ON FUNCTION public.search_roommate_candidates(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_roommate_preference(UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.clear_roommate_preference(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.my_roommate_preferences() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.roommate_suggested_beds() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_roommate_pairs() FROM PUBLIC;


GRANT EXECUTE ON FUNCTION public.current_student_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.roommates_are_mutual(UUID, UUID) TO authenticated;

GRANT EXECUTE ON FUNCTION public.search_roommate_candidates(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_roommate_preference(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.clear_roommate_preference(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.my_roommate_preferences() TO authenticated;
GRANT EXECUTE ON FUNCTION public.roommate_suggested_beds() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_roommate_pairs() TO authenticated;


-- ============================================================
-- TABLE PRIVILEGES
-- ============================================================

REVOKE ALL ON TABLE public.roommate_preferences FROM PUBLIC;

GRANT SELECT ON TABLE public.roommate_preferences TO authenticated;

COMMIT;