BEGIN;

-- ============================================================
-- ASOGLI HALL ROOM ALLOCATION
-- 007_student_onboarding.sql
--
-- Student activation:
--
--   Student ID + Access Code
--              ↓
--        Verify official roster
--              ↓
--        Link auth.users account
--              ↓
--        Consume access code
--              ↓
--        Student becomes active
--
-- Access codes are one-time credentials.
-- ============================================================


-- ============================================================
-- ACTIVATE STUDENT ACCOUNT
-- ============================================================

CREATE OR REPLACE FUNCTION public.activate_student_account(
    p_student_id TEXT,
    p_access_code TEXT
)
RETURNS TABLE (
    student_uuid UUID,
    student_id TEXT,
    student_name TEXT,
    level INTEGER,
    programme TEXT,
    gender public.gender_type
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_student public.students%ROWTYPE;
    v_user UUID;
BEGIN

    -- --------------------------------------------------------
    -- Authentication is required.
    -- The user must first create/sign into a Supabase account.
    -- --------------------------------------------------------

    v_user := auth.uid();

    IF v_user IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;


    -- --------------------------------------------------------
    -- Validate supplied credentials.
    -- Generic error prevents revealing which part failed.
    -- --------------------------------------------------------

    SELECT *
    INTO v_student
    FROM public.students
    WHERE UPPER(BTRIM(students.student_id))
              = UPPER(BTRIM(p_student_id))
      AND UPPER(BTRIM(students.access_code))
              = UPPER(BTRIM(p_access_code))
    FOR UPDATE;


    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invalid student ID or access code';
    END IF;


    -- --------------------------------------------------------
    -- Student must be eligible.
    -- --------------------------------------------------------

    IF NOT v_student.eligible THEN
        RAISE EXCEPTION 'This student is not eligible for activation';
    END IF;


    -- --------------------------------------------------------
    -- Access code can only be consumed once.
    -- --------------------------------------------------------

    IF v_student.access_code_used THEN
        RAISE EXCEPTION 'This access code has already been used';
    END IF;


    -- --------------------------------------------------------
    -- Student cannot already be linked to another account.
    -- --------------------------------------------------------

    IF v_student.user_id IS NOT NULL THEN
        RAISE EXCEPTION 'This student is already activated';
    END IF;


    -- --------------------------------------------------------
    -- The authenticated account must not already be linked
    -- to another student.
    -- --------------------------------------------------------

    IF EXISTS (
        SELECT 1
        FROM public.students
        WHERE user_id = v_user
    ) THEN
        RAISE EXCEPTION 'This account is already linked to a student';
    END IF;


    -- --------------------------------------------------------
    -- Ensure a profile exists.
    -- Normally created by the auth trigger.
    -- --------------------------------------------------------

    INSERT INTO public.profiles (
        id,
        full_name,
        role,
        is_active
    )
    VALUES (
        v_user,
        v_student.student_name,
        'student',
        TRUE
    )
    ON CONFLICT (id)
    DO UPDATE SET
        full_name = EXCLUDED.full_name,
        role = 'student',
        is_active = TRUE,
        updated_at = NOW();


    -- --------------------------------------------------------
    -- Link account and consume access code.
    -- --------------------------------------------------------

    UPDATE public.students
    SET
        user_id = v_user,
        access_code_used = TRUE,
        activated_at = NOW(),
        is_active = TRUE,
        updated_at = NOW()
    WHERE id = v_student.id;


    -- --------------------------------------------------------
    -- Return only information required by the frontend.
    -- Access code is NEVER returned.
    -- --------------------------------------------------------

    RETURN QUERY
    SELECT
        s.id,
        s.student_id,
        s.student_name,
        s.level,
        s.programme,
        s.gender
    FROM public.students s
    WHERE s.id = v_student.id;

END;
$$;


-- ============================================================
-- CURRENT STUDENT PROFILE
-- ============================================================

CREATE OR REPLACE FUNCTION public.my_student_profile()
RETURNS TABLE (
    student_uuid UUID,
    student_id TEXT,
    student_name TEXT,
    level INTEGER,
    programme TEXT,
    gender public.gender_type,
    eligible BOOLEAN,
    is_active BOOLEAN,
    activated_at TIMESTAMPTZ
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
    SELECT
        s.id,
        s.student_id,
        s.student_name,
        s.level,
        s.programme,
        s.gender,
        s.eligible,
        s.is_active,
        s.activated_at
    FROM public.students s
    WHERE s.user_id = auth.uid();
$$;


-- ============================================================
-- CHECK WHETHER CURRENT ACCOUNT IS ACTIVATED
-- ============================================================

CREATE OR REPLACE FUNCTION public.is_student_activated()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.students s
        WHERE s.user_id = auth.uid()
          AND s.access_code_used = TRUE
          AND s.is_active = TRUE
    );
$$;


-- ============================================================
-- ADMIN STUDENT ROSTER
--
-- Deliberately excludes access_code.
-- Access codes should not be exposed to the frontend after
-- roster import.
-- ============================================================

CREATE OR REPLACE FUNCTION public.admin_students(
    p_level INTEGER DEFAULT NULL,
    p_programme TEXT DEFAULT NULL,
    p_eligible BOOLEAN DEFAULT NULL,
    p_activated BOOLEAN DEFAULT NULL
)
RETURNS TABLE (
    student_uuid UUID,
    student_id TEXT,
    student_name TEXT,
    level INTEGER,
    programme TEXT,
    gender public.gender_type,
    eligible BOOLEAN,
    access_code_used BOOLEAN,
    activated_at TIMESTAMPTZ,
    is_active BOOLEAN,
    user_id UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
BEGIN

    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Administrator access required';
    END IF;

    RETURN QUERY
    SELECT
        s.id,
        s.student_id,
        s.student_name,
        s.level,
        s.programme,
        s.gender,
        s.eligible,
        s.access_code_used,
        s.activated_at,
        s.is_active,
        s.user_id
    FROM public.students s
    WHERE
        (p_level IS NULL OR s.level = p_level)
        AND
        (
            p_programme IS NULL
            OR s.programme = p_programme
        )
        AND
        (
            p_eligible IS NULL
            OR s.eligible = p_eligible
        )
        AND
        (
            p_activated IS NULL
            OR s.access_code_used = p_activated
        )
    ORDER BY
        s.level,
        s.student_id;

END;
$$;


-- ============================================================
-- GRANTS
-- ============================================================

GRANT EXECUTE
ON FUNCTION public.activate_student_account(TEXT, TEXT)
TO authenticated;

GRANT EXECUTE
ON FUNCTION public.my_student_profile()
TO authenticated;

GRANT EXECUTE
ON FUNCTION public.is_student_activated()
TO authenticated;

GRANT EXECUTE
ON FUNCTION public.admin_students(
    INTEGER,
    TEXT,
    BOOLEAN,
    BOOLEAN
)
TO authenticated;


-- ============================================================
-- SECURITY
-- ============================================================

REVOKE ALL
ON FUNCTION public.activate_student_account(TEXT, TEXT)
FROM PUBLIC;

REVOKE ALL
ON FUNCTION public.my_student_profile()
FROM PUBLIC;

REVOKE ALL
ON FUNCTION public.is_student_activated()
FROM PUBLIC;

REVOKE ALL
ON FUNCTION public.admin_students(
    INTEGER,
    TEXT,
    BOOLEAN,
    BOOLEAN
)
FROM PUBLIC;


COMMIT;