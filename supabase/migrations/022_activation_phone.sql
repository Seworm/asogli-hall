BEGIN;

-- ============================================================
-- ASOGLI HALL ROOM ALLOCATION
-- 022_activation_phone.sql
--
-- Harden student activation:
--   • Accept phone number during activation
--   • Persist phone number to students.phone
--   • Preserve the existing 2-argument calling style through
--     a default value on the new third parameter
-- ============================================================


-- ------------------------------------------------------------
-- Remove the old 2-argument function.
--
-- We intentionally remove it rather than leaving two overloads
-- that could create ambiguity or allow callers to use the
-- outdated implementation.
-- ------------------------------------------------------------

DROP FUNCTION IF EXISTS public.activate_student_account(
    TEXT,
    TEXT
);


-- ------------------------------------------------------------
-- Canonical student activation function
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.activate_student_account(
    p_student_id TEXT,
    p_access_code TEXT,
    p_phone TEXT DEFAULT NULL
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
    v_phone TEXT;
BEGIN

    -- --------------------------------------------------------
    -- Authentication is required.
    -- --------------------------------------------------------

    v_user := auth.uid();

    IF v_user IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;


    -- --------------------------------------------------------
    -- Normalize phone input.
    -- Empty strings become NULL.
    -- --------------------------------------------------------

    v_phone := NULLIF(BTRIM(p_phone), '');


    -- --------------------------------------------------------
    -- Validate supplied credentials.
    --
    -- Generic error prevents revealing which credential failed.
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
    -- One authenticated account can only belong to one student.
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
    -- Normally created by the Auth trigger.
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
    -- Link account, consume access code and save phone.
    -- --------------------------------------------------------

    UPDATE public.students
    SET
        user_id = v_user,
        access_code_used = TRUE,
        activated_at = NOW(),
        is_active = TRUE,
        phone = v_phone,
        updated_at = NOW()
    WHERE id = v_student.id;


    -- --------------------------------------------------------
    -- Return only information required by the frontend.
    --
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
-- GRANTS
-- ============================================================

GRANT EXECUTE
ON FUNCTION public.activate_student_account(TEXT, TEXT, TEXT)
TO authenticated;


-- ============================================================
-- SECURITY
-- ============================================================

REVOKE ALL
ON FUNCTION public.activate_student_account(TEXT, TEXT, TEXT)
FROM PUBLIC;


COMMIT;