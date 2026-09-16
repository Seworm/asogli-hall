BEGIN;

-- ============================================================
-- 026 ADMIN STUDENT CREATION
-- ============================================================

CREATE OR REPLACE FUNCTION public.admin_create_student(
    p_student_id TEXT,
    p_student_name TEXT,
    p_level INTEGER,
    p_programme TEXT,
    p_gender public.gender_type DEFAULT NULL,
    p_phone TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_actor UUID;
    v_actor_role public.user_role;

    v_student_id TEXT;
    v_student_name TEXT;
    v_programme TEXT;
    v_phone TEXT;

    v_access_code TEXT;
    v_code_chars CONSTANT TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    v_student_uuid UUID;
    v_char_index INTEGER;
    v_byte INTEGER;
    v_attempt INTEGER;
    v_code TEXT;
BEGIN

    -- ========================================================
    -- AUTHENTICATION
    -- ========================================================

    v_actor := auth.uid();

    IF v_actor IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;


    -- ========================================================
    -- ADMIN AUTHORIZATION
    -- ========================================================

    SELECT role
    INTO v_actor_role
    FROM public.profiles
    WHERE id = v_actor
      AND is_active = TRUE;

    IF v_actor_role NOT IN ('admin', 'super_admin') THEN
        RAISE EXCEPTION
            'Only administrators can create students';
    END IF;


    -- ========================================================
    -- NORMALIZE INPUT
    -- ========================================================

    v_student_id := NULLIF(BTRIM(p_student_id), '');
    v_student_name := NULLIF(BTRIM(p_student_name), '');
    v_programme := NULLIF(BTRIM(p_programme), '');
    v_phone := NULLIF(BTRIM(p_phone), '');


    -- ========================================================
    -- VALIDATION
    -- ========================================================

    IF v_student_id IS NULL THEN
        RAISE EXCEPTION 'Student ID is required';
    END IF;

    IF v_student_name IS NULL THEN
        RAISE EXCEPTION 'Student name is required';
    END IF;

    IF v_programme IS NULL THEN
        RAISE EXCEPTION 'Programme is required';
    END IF;

    IF p_level IS NULL
       OR p_level NOT IN (100, 200, 300, 400, 500, 600)
    THEN
        RAISE EXCEPTION 'Invalid student level';
    END IF;


    -- ========================================================
    -- DUPLICATE STUDENT ID
    -- ========================================================

    IF EXISTS (
        SELECT 1
        FROM public.students s
        WHERE UPPER(BTRIM(s.student_id))
              = UPPER(v_student_id)
    ) THEN
        RAISE EXCEPTION
            'A student with ID "%" already exists',
            v_student_id;
    END IF;


    -- ========================================================
    -- GENERATE UNIQUE ACCESS CODE
    --
    -- Alphabet deliberately excludes:
    -- 0, 1, I, O
    --
    -- Format:
    -- XXXX-XXXX
    -- ========================================================

    v_attempt := 0;

    LOOP

        v_attempt := v_attempt + 1;

        IF v_attempt > 20 THEN
            RAISE EXCEPTION
                'Unable to generate a unique access code. Please try again';
        END IF;

        v_code := '';

        FOR v_char_index IN 1..8 LOOP

            LOOP
                v_byte := get_byte(extensions.gen_random_bytes(1), 0);

                -- 240 is divisible by 30.
                -- Reject 240..255 to avoid modulo bias.
                EXIT WHEN v_byte < 240;
            END LOOP;

            v_code := v_code ||
                substr(
                    v_code_chars,
                    (v_byte % length(v_code_chars)) + 1,
                    1
                );

        END LOOP;

        v_access_code :=
            substr(v_code, 1, 4)
            || '-'
            || substr(v_code, 5, 4);


        IF NOT EXISTS (
            SELECT 1
            FROM public.students s
            WHERE UPPER(BTRIM(s.access_code))
                  = UPPER(v_access_code)
        ) THEN
            EXIT;
        END IF;

    END LOOP;


    -- ========================================================
    -- CREATE STUDENT
    -- ========================================================

    INSERT INTO public.students (
        student_id,
        student_name,
        level,
        programme,
        gender,
        eligible,
        access_code,
        access_code_used,
        activated_at,
        user_id,
        phone,
        is_active
    )
    VALUES (
        v_student_id,
        v_student_name,
        p_level,
        v_programme,
        p_gender,
        TRUE,
        v_access_code,
        FALSE,
        NULL,
        NULL,
        v_phone,
        TRUE
    )
    RETURNING id
    INTO v_student_uuid;


    -- ========================================================
    -- AUDIT
    --
    -- Never store the access code in the audit log.
    -- ========================================================

    INSERT INTO public.audit_logs (
        actor_id,
        action,
        entity_type,
        entity_id,
        metadata
    )
    VALUES (
        v_actor,
        'student.created',
        'student',
        v_student_uuid,
        jsonb_build_object(
            'student_id', v_student_id,
            'student_name', v_student_name,
            'level', p_level,
            'programme', v_programme,
            'gender', p_gender,
            'phone', v_phone
        )
    );


    -- ========================================================
    -- RETURN
    --
    -- The access code is returned only during creation.
    -- ========================================================

    RETURN jsonb_build_object(
        'success', TRUE,
        'student_uuid', v_student_uuid,
        'student_id', v_student_id,
        'student_name', v_student_name,
        'level', p_level,
        'programme', v_programme,
        'gender', p_gender,
        'phone', v_phone,
        'access_code', v_access_code
    );


EXCEPTION
    WHEN unique_violation THEN
        RAISE EXCEPTION
            'A student with that ID or access code already exists. Please try again.';
END;
$$;


REVOKE ALL
ON FUNCTION public.admin_create_student(
    TEXT,
    TEXT,
    INTEGER,
    TEXT,
    public.gender_type,
    TEXT
)
FROM PUBLIC;


GRANT EXECUTE
ON FUNCTION public.admin_create_student(
    TEXT,
    TEXT,
    INTEGER,
    TEXT,
    public.gender_type,
    TEXT
)
TO authenticated;


COMMIT;
