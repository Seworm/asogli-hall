BEGIN;

-- ============================================================
-- ASOGLI HALL ROOM ALLOCATION
-- 024_problem_reporting.sql
--
-- Student problem / maintenance reporting system
-- ============================================================

-- ============================================================
-- ENUMS
-- ============================================================

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_type
        WHERE typname = 'problem_report_category'
    ) THEN
        CREATE TYPE public.problem_report_category AS ENUM (
            'allocation',
            'room_bed',
            'water_plumbing',
            'electricity',
            'furniture',
            'cleaning_sanitation',
            'security',
            'roommate',
            'access_account',
            'maintenance',
            'urgent',
            'other'
        );
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_type
        WHERE typname = 'problem_report_priority'
    ) THEN
        CREATE TYPE public.problem_report_priority AS ENUM (
            'normal',
            'high',
            'urgent'
        );
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_type
        WHERE typname = 'problem_report_status'
    ) THEN
        CREATE TYPE public.problem_report_status AS ENUM (
            'submitted',
            'acknowledged',
            'in_progress',
            'resolved',
            'closed'
        );
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_type
        WHERE typname = 'problem_report_sender_role'
    ) THEN
        CREATE TYPE public.problem_report_sender_role AS ENUM (
            'student',
            'admin',
            'system'
        );
    END IF;
END
$$;


-- ============================================================
-- PROBLEM REPORTS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.problem_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    report_number TEXT NOT NULL UNIQUE,

    student_id UUID NOT NULL
        REFERENCES public.students(id)
        ON DELETE RESTRICT,

    allocation_id UUID
        REFERENCES public.allocations(id)
        ON DELETE SET NULL,

    category public.problem_report_category NOT NULL,

    priority public.problem_report_priority
        NOT NULL DEFAULT 'normal',

    status public.problem_report_status
        NOT NULL DEFAULT 'submitted',

    subject TEXT NOT NULL
        CHECK (char_length(btrim(subject)) BETWEEN 3 AND 160),

    description TEXT NOT NULL
        CHECK (char_length(btrim(description)) BETWEEN 10 AND 5000),

    resolution TEXT,

    resolved_at TIMESTAMPTZ,

    closed_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================
-- MESSAGE / COMMUNICATION THREAD
-- ============================================================

CREATE TABLE IF NOT EXISTS public.problem_report_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    report_id UUID NOT NULL
        REFERENCES public.problem_reports(id)
        ON DELETE CASCADE,

    sender_id UUID
        REFERENCES public.profiles(id)
        ON DELETE SET NULL,

    sender_role public.problem_report_sender_role NOT NULL,

    message TEXT NOT NULL
        CHECK (char_length(btrim(message)) BETWEEN 1 AND 5000),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================
-- STATUS HISTORY
-- ============================================================

CREATE TABLE IF NOT EXISTS public.problem_report_status_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    report_id UUID NOT NULL
        REFERENCES public.problem_reports(id)
        ON DELETE CASCADE,

    old_status public.problem_report_status,

    new_status public.problem_report_status NOT NULL,

    changed_by UUID
        REFERENCES public.profiles(id)
        ON DELETE SET NULL,

    note TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================
-- REPORT NUMBER SEQUENCE
-- ============================================================

CREATE SEQUENCE IF NOT EXISTS public.problem_report_number_seq;


-- ============================================================
-- INDEXES
-- ============================================================

CREATE INDEX IF NOT EXISTS problem_reports_student_idx
ON public.problem_reports(student_id);

CREATE INDEX IF NOT EXISTS problem_reports_status_idx
ON public.problem_reports(status);

CREATE INDEX IF NOT EXISTS problem_reports_category_idx
ON public.problem_reports(category);

CREATE INDEX IF NOT EXISTS problem_reports_priority_idx
ON public.problem_reports(priority);

CREATE INDEX IF NOT EXISTS problem_reports_allocation_idx
ON public.problem_reports(allocation_id);

CREATE INDEX IF NOT EXISTS problem_reports_created_idx
ON public.problem_reports(created_at DESC);

CREATE INDEX IF NOT EXISTS problem_report_messages_report_idx
ON public.problem_report_messages(report_id);

CREATE INDEX IF NOT EXISTS problem_report_messages_created_idx
ON public.problem_report_messages(created_at);

CREATE INDEX IF NOT EXISTS problem_report_history_report_idx
ON public.problem_report_status_history(report_id);

CREATE INDEX IF NOT EXISTS problem_report_history_created_idx
ON public.problem_report_status_history(created_at);


-- ============================================================
-- REPORT NUMBER GENERATOR
-- ============================================================

CREATE OR REPLACE FUNCTION public.generate_problem_report_number()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    next_number BIGINT;
BEGIN
    next_number := nextval('public.problem_report_number_seq');

    RETURN 'AH-' ||
           TO_CHAR(CURRENT_DATE, 'YYYY') ||
           '-' ||
           LPAD(next_number::TEXT, 6, '0');
END;
$$;


-- ============================================================
-- AUTOMATIC REPORT NUMBER
-- ============================================================

CREATE OR REPLACE FUNCTION public.set_problem_report_number()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.report_number IS NULL OR btrim(NEW.report_number) = '' THEN
        NEW.report_number := public.generate_problem_report_number();
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS problem_reports_number_trigger
ON public.problem_reports;

CREATE TRIGGER problem_reports_number_trigger
BEFORE INSERT ON public.problem_reports
FOR EACH ROW
EXECUTE FUNCTION public.set_problem_report_number();


-- ============================================================
-- UPDATED_AT
-- ============================================================

CREATE OR REPLACE FUNCTION public.touch_problem_report()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS problem_reports_updated_at_trigger
ON public.problem_reports;

CREATE TRIGGER problem_reports_updated_at_trigger
BEFORE UPDATE ON public.problem_reports
FOR EACH ROW
EXECUTE FUNCTION public.touch_problem_report();


-- ============================================================
-- STUDENT: CREATE PROBLEM REPORT
--
-- Identity comes from auth.uid().
-- Student cannot submit a report on behalf of another student.
-- Current active allocation is captured automatically.
-- ============================================================

CREATE OR REPLACE FUNCTION public.create_problem_report(
    p_category public.problem_report_category,
    p_priority public.problem_report_priority,
    p_subject TEXT,
    p_description TEXT
)
RETURNS TABLE (
    report_id UUID,
    report_number TEXT,
    status public.problem_report_status,
    created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_student_id UUID;
    v_allocation_id UUID;
    v_report_id UUID;
    v_report_number TEXT;
    v_created_at TIMESTAMPTZ;
BEGIN

    -- --------------------------------------------------------
    -- Authenticated user required
    -- --------------------------------------------------------

    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;


    -- --------------------------------------------------------
    -- Find active student account
    -- --------------------------------------------------------

    SELECT s.id
    INTO v_student_id
    FROM public.students s
    WHERE s.user_id = auth.uid()
      AND s.is_active = TRUE
    LIMIT 1;

    IF v_student_id IS NULL THEN
        RAISE EXCEPTION 'Active student account not found';
    END IF;


    -- --------------------------------------------------------
    -- Find current active allocation
    -- --------------------------------------------------------

    SELECT a.id
    INTO v_allocation_id
    FROM public.allocations a
    WHERE a.student_id = v_student_id
      AND a.status = 'active'::public.allocation_status
    ORDER BY a.allocated_at DESC
    LIMIT 1;


    -- --------------------------------------------------------
    -- Validate text
    -- --------------------------------------------------------

    IF p_subject IS NULL
       OR char_length(btrim(p_subject)) < 3 THEN
        RAISE EXCEPTION 'Subject is too short';
    END IF;

    IF char_length(btrim(p_subject)) > 160 THEN
        RAISE EXCEPTION 'Subject is too long';
    END IF;

    IF p_description IS NULL
       OR char_length(btrim(p_description)) < 10 THEN
        RAISE EXCEPTION 'Description is too short';
    END IF;

    IF char_length(btrim(p_description)) > 5000 THEN
        RAISE EXCEPTION 'Description is too long';
    END IF;


    -- --------------------------------------------------------
    -- Create report
    -- --------------------------------------------------------

    INSERT INTO public.problem_reports (
        student_id,
        allocation_id,
        category,
        priority,
        subject,
        description
    )
    VALUES (
        v_student_id,
        v_allocation_id,
        p_category,
        p_priority,
        btrim(p_subject),
        btrim(p_description)
    )
    RETURNING
        id,
        report_number,
        created_at
    INTO
        v_report_id,
        v_report_number,
        v_created_at;


    -- --------------------------------------------------------
    -- Initial status history
    -- --------------------------------------------------------

    INSERT INTO public.problem_report_status_history (
        report_id,
        old_status,
        new_status,
        changed_by,
        note
    )
    VALUES (
        v_report_id,
        NULL,
        'submitted'::public.problem_report_status,
        (
            SELECT p.id
            FROM public.profiles p
            WHERE p.id = auth.uid()
        ),
        'Problem report submitted by student'
    );


    -- --------------------------------------------------------
    -- Initial message
    -- --------------------------------------------------------

    INSERT INTO public.problem_report_messages (
        report_id,
        sender_id,
        sender_role,
        message
    )
    VALUES (
        v_report_id,
        auth.uid(),
        'student'::public.problem_report_sender_role,
        btrim(p_description)
    );


    -- --------------------------------------------------------
    -- Audit
    -- --------------------------------------------------------

    PERFORM public.write_audit_log(
        'problem_report_created',
        'problem_report',
        v_report_id,
        '{}'::JSONB,
        jsonb_build_object(
            'report_number', v_report_number,
            'category', p_category,
            'priority', p_priority,
            'student_id', v_student_id,
            'allocation_id', v_allocation_id
        )
    );


    RETURN QUERY
    SELECT
        v_report_id,
        v_report_number,
        'submitted'::public.problem_report_status,
        v_created_at;
END;
$$;


-- ============================================================
-- STUDENT: VIEW OWN REPORTS
-- ============================================================

CREATE OR REPLACE FUNCTION public.my_problem_reports()
RETURNS TABLE (
    report_id UUID,
    report_number TEXT,
    category public.problem_report_category,
    priority public.problem_report_priority,
    status public.problem_report_status,
    subject TEXT,
    description TEXT,
    resolution TEXT,
    created_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ,
    resolved_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ,
    block_code TEXT,
    room_number TEXT,
    bed_number INTEGER
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        pr.id,
        pr.report_number,
        pr.category,
        pr.priority,
        pr.status,
        pr.subject,
        pr.description,
        pr.resolution,
        pr.created_at,
        pr.updated_at,
        pr.resolved_at,
        pr.closed_at,
        bl.code,
        r.room_number,
        b.bed_number
    FROM public.problem_reports pr

    LEFT JOIN public.allocations a
        ON a.id = pr.allocation_id

    LEFT JOIN public.beds b
        ON b.id = a.bed_id

    LEFT JOIN public.rooms r
        ON r.id = b.room_id

    LEFT JOIN public.blocks bl
        ON bl.id = r.block_id

    WHERE pr.student_id = (
        SELECT s.id
        FROM public.students s
        WHERE s.user_id = auth.uid()
          AND s.is_active = TRUE
        LIMIT 1
    )
    ORDER BY pr.created_at DESC;
$$;


-- ============================================================
-- STUDENT: VIEW ONE OWN REPORT
-- ============================================================

CREATE OR REPLACE FUNCTION public.my_problem_report(
    p_report_id UUID
)
RETURNS TABLE (
    report_id UUID,
    report_number TEXT,
    category public.problem_report_category,
    priority public.problem_report_priority,
    status public.problem_report_status,
    subject TEXT,
    description TEXT,
    resolution TEXT,
    created_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ,
    resolved_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ,
    block_code TEXT,
    room_number TEXT,
    bed_number INTEGER
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        pr.id,
        pr.report_number,
        pr.category,
        pr.priority,
        pr.status,
        pr.subject,
        pr.description,
        pr.resolution,
        pr.created_at,
        pr.updated_at,
        pr.resolved_at,
        pr.closed_at,
        bl.code,
        r.room_number,
        b.bed_number
    FROM public.problem_reports pr

    LEFT JOIN public.allocations a
        ON a.id = pr.allocation_id

    LEFT JOIN public.beds b
        ON b.id = a.bed_id

    LEFT JOIN public.rooms r
        ON r.id = b.room_id

    LEFT JOIN public.blocks bl
        ON bl.id = r.block_id

    WHERE pr.id = p_report_id
      AND pr.student_id = (
          SELECT s.id
          FROM public.students s
          WHERE s.user_id = auth.uid()
            AND s.is_active = TRUE
          LIMIT 1
      );
$$;


-- ============================================================
-- STUDENT: VIEW OWN REPORT MESSAGES
-- ============================================================

CREATE OR REPLACE FUNCTION public.my_problem_report_messages(
    p_report_id UUID
)
RETURNS TABLE (
    message_id UUID,
    sender_role public.problem_report_sender_role,
    message TEXT,
    created_at TIMESTAMPTZ
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        m.id,
        m.sender_role,
        m.message,
        m.created_at
    FROM public.problem_report_messages m
    JOIN public.problem_reports pr
        ON pr.id = m.report_id
    WHERE m.report_id = p_report_id
      AND pr.student_id = (
          SELECT s.id
          FROM public.students s
          WHERE s.user_id = auth.uid()
            AND s.is_active = TRUE
          LIMIT 1
      )
    ORDER BY m.created_at ASC;
$$;


-- ============================================================
-- STUDENT: ADD MESSAGE
-- ============================================================

CREATE OR REPLACE FUNCTION public.add_problem_report_message(
    p_report_id UUID,
    p_message TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_student_id UUID;
    v_message_id UUID;
    v_status public.problem_report_status;
BEGIN

    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    SELECT s.id
    INTO v_student_id
    FROM public.students s
    WHERE s.user_id = auth.uid()
      AND s.is_active = TRUE
    LIMIT 1;

    IF v_student_id IS NULL THEN
        RAISE EXCEPTION 'Active student account not found';
    END IF;

    IF p_message IS NULL
       OR char_length(btrim(p_message)) < 1 THEN
        RAISE EXCEPTION 'Message cannot be empty';
    END IF;

    IF char_length(btrim(p_message)) > 5000 THEN
        RAISE EXCEPTION 'Message is too long';
    END IF;

    SELECT pr.status
    INTO v_status
    FROM public.problem_reports pr
    WHERE pr.id = p_report_id
      AND pr.student_id = v_student_id;

    IF v_status IS NULL THEN
        RAISE EXCEPTION 'Report not found';
    END IF;

    IF v_status = 'closed'::public.problem_report_status THEN
        RAISE EXCEPTION 'This report is closed';
    END IF;

    INSERT INTO public.problem_report_messages (
        report_id,
        sender_id,
        sender_role,
        message
    )
    VALUES (
        p_report_id,
        auth.uid(),
        'student',
        btrim(p_message)
    )
    RETURNING id
    INTO v_message_id;

    UPDATE public.problem_reports
    SET updated_at = NOW()
    WHERE id = p_report_id;

    RETURN v_message_id;
END;
$$;


-- ============================================================
-- ADMIN: VIEW ALL REPORTS
-- ============================================================

CREATE OR REPLACE FUNCTION public.admin_problem_reports()
RETURNS TABLE (
    report_id UUID,
    report_number TEXT,
    student_id UUID,
    student_number TEXT,
    student_name TEXT,
    level INTEGER,
    programme TEXT,
    gender public.gender_type,
    category public.problem_report_category,
    priority public.problem_report_priority,
    status public.problem_report_status,
    subject TEXT,
    description TEXT,
    resolution TEXT,
    created_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ,
    resolved_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ,
    allocation_id UUID,
    block_code TEXT,
    room_number TEXT,
    bed_number INTEGER
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        pr.id,
        pr.report_number,
        s.id,
        s.student_id,
        s.student_name,
        s.level,
        s.programme,
        s.gender,
        pr.category,
        pr.priority,
        pr.status,
        pr.subject,
        pr.description,
        pr.resolution,
        pr.created_at,
        pr.updated_at,
        pr.resolved_at,
        pr.closed_at,
        pr.allocation_id,
        bl.code,
        r.room_number,
        b.bed_number
    FROM public.problem_reports pr

    JOIN public.students s
        ON s.id = pr.student_id

    LEFT JOIN public.allocations a
        ON a.id = pr.allocation_id

    LEFT JOIN public.beds b
        ON b.id = a.bed_id

    LEFT JOIN public.rooms r
        ON r.id = b.room_id

    LEFT JOIN public.blocks bl
        ON bl.id = r.block_id

    WHERE public.is_admin()

    ORDER BY
        CASE pr.priority
            WHEN 'urgent' THEN 1
            WHEN 'high' THEN 2
            ELSE 3
        END,
        CASE pr.status
            WHEN 'submitted' THEN 1
            WHEN 'acknowledged' THEN 2
            WHEN 'in_progress' THEN 3
            WHEN 'resolved' THEN 4
            WHEN 'closed' THEN 5
        END,
        pr.created_at DESC;
$$;


-- ============================================================
-- ADMIN: VIEW REPORT MESSAGES
-- ============================================================

CREATE OR REPLACE FUNCTION public.admin_problem_report_messages(
    p_report_id UUID
)
RETURNS TABLE (
    message_id UUID,
    sender_id UUID,
    sender_role public.problem_report_sender_role,
    message TEXT,
    created_at TIMESTAMPTZ
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        m.id,
        m.sender_id,
        m.sender_role,
        m.message,
        m.created_at
    FROM public.problem_report_messages m
    WHERE public.is_admin()
      AND m.report_id = p_report_id
    ORDER BY m.created_at ASC;
$$;


-- ============================================================
-- ADMIN: CHANGE STATUS
-- ============================================================

CREATE OR REPLACE FUNCTION public.admin_update_problem_report_status(
    p_report_id UUID,
    p_new_status public.problem_report_status,
    p_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_old_status public.problem_report_status;
    v_now TIMESTAMPTZ := NOW();
BEGIN

    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Administrator access required';
    END IF;

    SELECT status
    INTO v_old_status
    FROM public.problem_reports
    WHERE id = p_report_id
    FOR UPDATE;

    IF v_old_status IS NULL THEN
        RAISE EXCEPTION 'Problem report not found';
    END IF;

    IF v_old_status = p_new_status THEN
        RETURN jsonb_build_object(
            'success', TRUE,
            'status', v_old_status
        );
    END IF;

    UPDATE public.problem_reports
    SET
        status = p_new_status,
        resolved_at = CASE
            WHEN p_new_status = 'resolved'
            THEN COALESCE(resolved_at, v_now)
            ELSE resolved_at
        END,
        closed_at = CASE
            WHEN p_new_status = 'closed'
            THEN COALESCE(closed_at, v_now)
            ELSE closed_at
        END,
        updated_at = v_now
    WHERE id = p_report_id;

    INSERT INTO public.problem_report_status_history (
        report_id,
        old_status,
        new_status,
        changed_by,
        note
    )
    VALUES (
        p_report_id,
        v_old_status,
        p_new_status,
        auth.uid(),
        NULLIF(btrim(p_note), '')
    );

    PERFORM public.write_audit_log(
        'problem_report_status_changed',
        'problem_report',
        p_report_id,
        jsonb_build_object(
            'status', v_old_status
        ),
        jsonb_build_object(
            'status', p_new_status,
            'note', p_note
        )
    );

    RETURN jsonb_build_object(
        'success', TRUE,
        'old_status', v_old_status,
        'new_status', p_new_status
    );
END;
$$;


-- ============================================================
-- ADMIN: ADD MESSAGE
-- ============================================================

CREATE OR REPLACE FUNCTION public.admin_add_problem_report_message(
    p_report_id UUID,
    p_message TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_message_id UUID;
BEGIN

    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Administrator access required';
    END IF;

    IF p_message IS NULL
       OR char_length(btrim(p_message)) < 1 THEN
        RAISE EXCEPTION 'Message cannot be empty';
    END IF;

    IF char_length(btrim(p_message)) > 5000 THEN
        RAISE EXCEPTION 'Message is too long';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.problem_reports
        WHERE id = p_report_id
    ) THEN
        RAISE EXCEPTION 'Problem report not found';
    END IF;

    INSERT INTO public.problem_report_messages (
        report_id,
        sender_id,
        sender_role,
        message
    )
    VALUES (
        p_report_id,
        auth.uid(),
        'admin',
        btrim(p_message)
    )
    RETURNING id
    INTO v_message_id;

    UPDATE public.problem_reports
    SET updated_at = NOW()
    WHERE id = p_report_id;

    RETURN v_message_id;
END;
$$;


-- ============================================================
-- ADMIN: SET RESOLUTION
-- ============================================================

CREATE OR REPLACE FUNCTION public.admin_resolve_problem_report(
    p_report_id UUID,
    p_resolution TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_now TIMESTAMPTZ := NOW();
BEGIN

    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Administrator access required';
    END IF;

    IF p_resolution IS NULL
       OR char_length(btrim(p_resolution)) < 3 THEN
        RAISE EXCEPTION 'Resolution is required';
    END IF;

    UPDATE public.problem_reports
    SET
        resolution = btrim(p_resolution),
        status = 'resolved',
        resolved_at = COALESCE(resolved_at, v_now),
        updated_at = v_now
    WHERE id = p_report_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Problem report not found';
    END IF;

    INSERT INTO public.problem_report_status_history (
        report_id,
        old_status,
        new_status,
        changed_by,
        note
    )
    SELECT
        p_report_id,
        'in_progress'::public.problem_report_status,
        'resolved'::public.problem_report_status,
        auth.uid(),
        btrim(p_resolution)
    WHERE NOT EXISTS (
        SELECT 1
        FROM public.problem_report_status_history h
        WHERE h.report_id = p_report_id
          AND h.new_status = 'resolved'
    );

    PERFORM public.write_audit_log(
        'problem_report_resolved',
        'problem_report',
        p_report_id,
        '{}'::JSONB,
        jsonb_build_object(
            'resolution', p_resolution
        )
    );

    RETURN jsonb_build_object(
        'success', TRUE,
        'status', 'resolved'
    );
END;
$$;


-- ============================================================
-- ADMIN: VIEW STATUS HISTORY
-- ============================================================

CREATE OR REPLACE FUNCTION public.admin_problem_report_history(
    p_report_id UUID
)
RETURNS TABLE (
    history_id UUID,
    old_status public.problem_report_status,
    new_status public.problem_report_status,
    changed_by UUID,
    note TEXT,
    created_at TIMESTAMPTZ
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        h.id,
        h.old_status,
        h.new_status,
        h.changed_by,
        h.note,
        h.created_at
    FROM public.problem_report_status_history h
    WHERE public.is_admin()
      AND h.report_id = p_report_id
    ORDER BY h.created_at ASC;
$$;


-- ============================================================
-- RLS
-- ============================================================

ALTER TABLE public.problem_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.problem_report_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.problem_report_status_history ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- RLS POLICIES
--
-- RPCs are SECURITY DEFINER, so normal student access is
-- deliberately kept restricted.
-- ============================================================

DROP POLICY IF EXISTS problem_reports_student_select
ON public.problem_reports;

CREATE POLICY problem_reports_student_select
ON public.problem_reports
FOR SELECT
TO authenticated
USING (
    student_id = (
        SELECT s.id
        FROM public.students s
        WHERE s.user_id = auth.uid()
          AND s.is_active = TRUE
        LIMIT 1
    )
);


DROP POLICY IF EXISTS problem_report_messages_student_select
ON public.problem_report_messages;

CREATE POLICY problem_report_messages_student_select
ON public.problem_report_messages
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.problem_reports pr
        JOIN public.students s
            ON s.id = pr.student_id
        WHERE pr.id = problem_report_messages.report_id
          AND s.user_id = auth.uid()
          AND s.is_active = TRUE
    )
);


DROP POLICY IF EXISTS problem_report_history_student_select
ON public.problem_report_status_history;

CREATE POLICY problem_report_history_student_select
ON public.problem_report_status_history
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.problem_reports pr
        JOIN public.students s
            ON s.id = pr.student_id
        WHERE pr.id = problem_report_status_history.report_id
          AND s.user_id = auth.uid()
          AND s.is_active = TRUE
    )
);


-- ============================================================
-- FUNCTION PERMISSIONS
-- ============================================================

REVOKE ALL ON FUNCTION public.generate_problem_report_number()
FROM PUBLIC;

REVOKE ALL ON FUNCTION public.set_problem_report_number()
FROM PUBLIC;

REVOKE ALL ON FUNCTION public.create_problem_report(
    public.problem_report_category,
    public.problem_report_priority,
    TEXT,
    TEXT
)
FROM PUBLIC;

REVOKE ALL ON FUNCTION public.my_problem_reports()
FROM PUBLIC;

REVOKE ALL ON FUNCTION public.my_problem_report(UUID)
FROM PUBLIC;

REVOKE ALL ON FUNCTION public.my_problem_report_messages(UUID)
FROM PUBLIC;

REVOKE ALL ON FUNCTION public.add_problem_report_message(UUID, TEXT)
FROM PUBLIC;

REVOKE ALL ON FUNCTION public.admin_problem_reports()
FROM PUBLIC;

REVOKE ALL ON FUNCTION public.admin_problem_report_messages(UUID)
FROM PUBLIC;

REVOKE ALL ON FUNCTION public.admin_update_problem_report_status(
    UUID,
    public.problem_report_status,
    TEXT
)
FROM PUBLIC;

REVOKE ALL ON FUNCTION public.admin_add_problem_report_message(
    UUID,
    TEXT
)
FROM PUBLIC;

REVOKE ALL ON FUNCTION public.admin_resolve_problem_report(
    UUID,
    TEXT
)
FROM PUBLIC;

REVOKE ALL ON FUNCTION public.admin_problem_report_history(UUID)
FROM PUBLIC;


GRANT EXECUTE ON FUNCTION public.create_problem_report(
    public.problem_report_category,
    public.problem_report_priority,
    TEXT,
    TEXT
)
TO authenticated;

GRANT EXECUTE ON FUNCTION public.my_problem_reports()
TO authenticated;

GRANT EXECUTE ON FUNCTION public.my_problem_report(UUID)
TO authenticated;

GRANT EXECUTE ON FUNCTION public.my_problem_report_messages(UUID)
TO authenticated;

GRANT EXECUTE ON FUNCTION public.add_problem_report_message(UUID, TEXT)
TO authenticated;

GRANT EXECUTE ON FUNCTION public.admin_problem_reports()
TO authenticated;

GRANT EXECUTE ON FUNCTION public.admin_problem_report_messages(UUID)
TO authenticated;

GRANT EXECUTE ON FUNCTION public.admin_update_problem_report_status(
    UUID,
    public.problem_report_status,
    TEXT
)
TO authenticated;

GRANT EXECUTE ON FUNCTION public.admin_add_problem_report_message(
    UUID,
    TEXT
)
TO authenticated;

GRANT EXECUTE ON FUNCTION public.admin_resolve_problem_report(
    UUID,
    TEXT
)
TO authenticated;

GRANT EXECUTE ON FUNCTION public.admin_problem_report_history(UUID)
TO authenticated;


-- ============================================================
-- TABLE PRIVILEGES
-- ============================================================

REVOKE ALL ON TABLE public.problem_reports FROM PUBLIC;
REVOKE ALL ON TABLE public.problem_report_messages FROM PUBLIC;
REVOKE ALL ON TABLE public.problem_report_status_history FROM PUBLIC;

GRANT SELECT ON TABLE public.problem_reports TO authenticated;
GRANT SELECT ON TABLE public.problem_report_messages TO authenticated;
GRANT SELECT ON TABLE public.problem_report_status_history TO authenticated;


-- ============================================================
-- SEQUENCE PRIVILEGES
-- ============================================================

REVOKE ALL ON SEQUENCE public.problem_report_number_seq
FROM PUBLIC;

GRANT USAGE ON SEQUENCE public.problem_report_number_seq
TO authenticated;


COMMIT;