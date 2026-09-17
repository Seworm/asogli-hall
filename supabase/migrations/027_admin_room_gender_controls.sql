BEGIN;

-- ============================================================
-- 027 ADMIN ROOM GENDER CONTROLS
-- ============================================================
-- Controls the existing public.rooms.gender_rule field.
--
-- Allowed values:
--   any
--   male_only
--   female_only
--
-- Rules:
--   1. Authentication required.
--   2. Administrator access required.
--   3. Room is locked during the change.
--   4. A gender-restricted room cannot be changed if any
--      active occupant conflicts with the new rule.
--   5. A NULL occupant gender is also treated as a conflict
--      when applying a gender-specific rule.
--   6. Every successful change is audit logged.
-- ============================================================


CREATE OR REPLACE FUNCTION public.admin_set_room_gender_rule(
    p_room_id UUID,
    p_gender_rule public.room_gender_rule
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$

DECLARE
    v_room RECORD;
    v_old_rule public.room_gender_rule;
    v_conflict_count INTEGER;
BEGIN

    -- ========================================================
    -- AUTHENTICATION
    -- ========================================================

    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;


    -- ========================================================
    -- ADMIN ONLY
    -- ========================================================

    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Administrator access required';
    END IF;


    -- ========================================================
    -- LOCK ROOM
    -- ========================================================

    SELECT
        r.id,
        r.room_code,
        r.gender_rule
    INTO v_room
    FROM public.rooms r
    WHERE r.id = p_room_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Room not found';
    END IF;

    v_old_rule := v_room.gender_rule;


    -- ========================================================
    -- NO CHANGE
    -- ========================================================

    IF v_old_rule = p_gender_rule THEN
        RETURN TRUE;
    END IF;


    -- ========================================================
    -- CHECK ACTIVE OCCUPANTS
    -- ========================================================

    SELECT COUNT(*)
    INTO v_conflict_count
    FROM public.allocations a
    JOIN public.students s
        ON s.id = a.student_id
    JOIN public.beds b
        ON b.id = a.bed_id
    WHERE b.room_id = p_room_id
      AND a.status = 'active'::public.allocation_status
      AND (
            -- Male-only room:
            -- every active occupant must be male.
            (
                p_gender_rule = 'male_only'::public.room_gender_rule
                AND s.gender IS DISTINCT FROM
                    'male'::public.gender_type
            )

            OR

            -- Female-only room:
            -- every active occupant must be female.
            (
                p_gender_rule = 'female_only'::public.room_gender_rule
                AND s.gender IS DISTINCT FROM
                    'female'::public.gender_type
            )
      );


    IF v_conflict_count > 0 THEN
        RAISE EXCEPTION
            'Room % has % active occupant(s) who do not satisfy the selected gender rule',
            v_room.room_code,
            v_conflict_count;
    END IF;


    -- ========================================================
    -- UPDATE
    -- ========================================================

    UPDATE public.rooms
    SET
        gender_rule = p_gender_rule,
        updated_at = NOW()
    WHERE id = p_room_id;


    -- ========================================================
    -- AUDIT
    -- ========================================================

    PERFORM public.write_audit_log(
        'ADMIN_SET_ROOM_GENDER_RULE',
        'room',
        p_room_id,
        jsonb_build_object(
            'room_id', p_room_id,
            'room_code', v_room.room_code,
            'gender_rule', v_old_rule
        ),
        jsonb_build_object(
            'room_id', p_room_id,
            'room_code', v_room.room_code,
            'gender_rule', p_gender_rule
        )
    );


    RETURN TRUE;

END;
$function$;


-- ============================================================
-- PERMISSION
-- ============================================================

GRANT EXECUTE
ON FUNCTION public.admin_set_room_gender_rule(
    UUID,
    public.room_gender_rule
)
TO authenticated;


COMMIT;