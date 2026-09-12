BEGIN;

-- ============================================================
-- 014 STUDENT GENDER CONTROL
-- ============================================================
-- Gender is required for accommodation allocation.
--
-- Students may set/update their gender before allocation.
-- Once an active allocation exists, gender is locked.
--
-- Admins may correct gender before allocation.
-- Every change is audited.
-- ============================================================


CREATE OR REPLACE FUNCTION public.set_student_gender(
    p_student_id UUID,
    p_gender public.gender_type
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$

DECLARE
    v_student public.students%ROWTYPE;
    v_old_gender public.gender_type;
BEGIN

    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;


    -- --------------------------------------------------------
    -- Lock student
    -- --------------------------------------------------------

    SELECT *
    INTO v_student
    FROM public.students
    WHERE id = p_student_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Student not found';
    END IF;


    -- --------------------------------------------------------
    -- Authorization
    -- --------------------------------------------------------

    IF NOT public.is_admin()
       AND v_student.user_id <> auth.uid() THEN

        RAISE EXCEPTION
            'You are not authorized to update this student';
    END IF;


    -- --------------------------------------------------------
    -- Student must be active
    -- --------------------------------------------------------

    IF NOT v_student.is_active THEN
        RAISE EXCEPTION
            'Student account is inactive';
    END IF;


    -- --------------------------------------------------------
    -- Gender is required
    -- --------------------------------------------------------

    IF p_gender IS NULL THEN
        RAISE EXCEPTION
            'Gender is required';
    END IF;


    v_old_gender := v_student.gender;


    -- --------------------------------------------------------
    -- No change
    -- --------------------------------------------------------

    IF v_old_gender = p_gender THEN
        RETURN TRUE;
    END IF;


    -- --------------------------------------------------------
    -- Lock gender after allocation
    -- --------------------------------------------------------

    IF EXISTS (
        SELECT 1
        FROM public.allocations a
        WHERE a.student_id = p_student_id
          AND a.status = 'active'::public.allocation_status
    ) THEN

        RAISE EXCEPTION
            'Gender cannot be changed while the student has an active allocation';
    END IF;


    -- --------------------------------------------------------
    -- Update gender
    -- --------------------------------------------------------

    UPDATE public.students
    SET
        gender = p_gender,
        updated_at = NOW()
    WHERE id = p_student_id;


    -- --------------------------------------------------------
    -- Audit
    -- --------------------------------------------------------

    PERFORM public.write_audit_log(
        'SET_STUDENT_GENDER',
        'student',
        p_student_id,
        jsonb_build_object(
            'gender', v_old_gender
        ),
        jsonb_build_object(
            'gender', p_gender
        )
    );


    RETURN TRUE;

END;
$function$;


GRANT EXECUTE ON FUNCTION public.set_student_gender(
    UUID,
    public.gender_type
)
TO authenticated;


COMMIT;