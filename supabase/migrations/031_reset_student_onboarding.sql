BEGIN;

-- ============================================================
-- ASOGLI HALL ROOM ALLOCATION
-- 031_reset_student_onboarding.sql
--
-- Bulk reset of student activation state and gender.
--
-- Designed for re-issuing onboarding for a new academic year.
--
-- Deliberately does NOT delete auth.users rows: that requires
-- the service role key and is handled by the API route which
-- calls this function.
-- ============================================================


-- ============================================================
-- ACCESS CODE GENERATOR
--
-- Uses the same alphabet and format as admin_create_student so
-- reissued codes are indistinguishable from freshly issued ones.
-- ============================================================

CREATE OR REPLACE FUNCTION public.generate_student_access_code()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_code_chars CONSTANT TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    v_code TEXT;
    v_access_code TEXT;
    v_byte INTEGER;
    v_attempt INTEGER;
    v_char_index INTEGER;
BEGIN
    v_attempt := 0;

    LOOP
        v_attempt := v_attempt + 1;

        IF v_attempt > 20 THEN
            RAISE EXCEPTION
                'Unable to generate a unique access code';
        END IF;

        v_code := '';

        FOR v_char_index IN 1..8 LOOP

            LOOP
                v_byte := get_byte(extensions.gen_random_bytes(1), 0);

                -- 240 is divisible by 30; reject 240..255 for
                -- modulo bias.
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
            substr(v_code, 1, 4) || '-' || substr(v_code, 5, 4);

        IF NOT EXISTS (
            SELECT 1
            FROM public.students s
            WHERE UPPER(BTRIM(s.access_code)) = UPPER(v_access_code)
        ) THEN
            RETURN v_access_code;
        END IF;

    END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.generate_student_access_code()
    FROM PUBLIC;


-- ============================================================
-- PREVIEW
--
-- Reports what a reset would touch without changing anything.
-- The UI calls this to show a confirmation summary.
-- ============================================================

CREATE OR REPLACE FUNCTION public.admin_reset_student_onboarding_preview()
RETURNS TABLE (
    total_students BIGINT,
    activated_students BIGINT,
    inactive_but_linked BIGINT,
    gender_set_students BIGINT,
    gender_reset_students BIGINT,
    gender_skipped_allocated BIGINT,
    auth_users_to_delete BIGINT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Administrator access required';
    END IF;

    RETURN QUERY
    SELECT
        COUNT(*::BIGINT),
        COUNT(*) FILTER (WHERE s.access_code_used)::BIGINT,
        COUNT(*) FILTER (
            WHERE NOT s.access_code_used AND s.user_id IS NOT NULL
        )::BIGINT,
        COUNT(*) FILTER (WHERE s.gender IS NOT NULL)::BIGINT,
        COUNT(*) FILTER (
            WHERE s.gender IS NOT NULL
              AND NOT EXISTS (
                  SELECT 1
                  FROM public.allocations a
                  WHERE a.student_id = s.id
                    AND a.status = 'active'::public.allocation_status
              )
        )::BIGINT,
        COUNT(*) FILTER (
            WHERE s.gender IS NOT NULL
              AND EXISTS (
                  SELECT 1
                  FROM public.allocations a
                  WHERE a.student_id = s.id
                    AND a.status = 'active'::public.allocation_status
              )
        )::BIGINT,
        COUNT(*) FILTER (WHERE s.user_id IS NOT NULL)::BIGINT
    FROM public.students s;

END;
$$;


-- ============================================================
-- RESET
--
-- For every student:
--   * clears the three activation columns together, as
--     required by students_activation_state_check
--   * optionally issues a fresh access code
--   * clears gender, EXCEPT where an active allocation exists
--
-- Deliberately leaves is_active, eligible and allocations alone:
-- those reflect deliberate administrative decisions.
--
-- Returns the former auth user ids so the caller can delete the
-- orphaned auth.users rows.
-- ============================================================

CREATE OR REPLACE FUNCTION public.admin_reset_student_onboarding(
    p_regenerate_codes BOOLEAN DEFAULT TRUE
)
RETURNS TABLE (
    student_uuid UUID,
    student_number TEXT,
    student_name TEXT,
    former_user_id UUID,
    new_access_code TEXT,
    gender_reset BOOLEAN,
    gender_skipped BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_row RECORD;
    v_former_user_id UUID;
    v_old_gender public.gender_type;
    v_has_allocation BOOLEAN;
    v_new_code TEXT;
BEGIN
    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Administrator access required';
    END IF;

    FOR v_row IN
        SELECT
            s.id,
            s.student_id,
            s.student_name,
            s.gender,
            s.user_id,
            EXISTS (
                SELECT 1
                FROM public.allocations a
                WHERE a.student_id = s.id
                  AND a.status = 'active'::public.allocation_status
            ) AS has_allocation
        FROM public.students s
        ORDER BY s.student_id
    LOOP
        v_former_user_id := v_row.user_id;
        v_old_gender := v_row.gender;
        v_has_allocation := v_row.has_allocation;

        v_new_code := CASE
            WHEN p_regenerate_codes
            THEN public.generate_student_access_code()
            ELSE NULL
        END;

        -- --------------------------------------------------------
        -- Clear activation state. The three columns move together
        -- or the table CHECK constraint rejects the update.
        -- --------------------------------------------------------

        UPDATE public.students
        SET
            access_code_used = FALSE,
            activated_at = NULL,
            user_id = NULL,
            access_code = COALESCE(v_new_code, access_code),
            gender = CASE
                WHEN v_has_allocation THEN gender
                ELSE NULL
            END,
            updated_at = NOW()
        WHERE id = v_row.id;

        PERFORM public.write_audit_log(
            'RESET_STUDENT_ONBOARDING',
            'student',
            v_row.id,
            jsonb_build_object(
                'access_code_used', TRUE,
                'had_user_id', v_former_user_id IS NOT NULL
            ),
            jsonb_build_object(
                'access_code_issued', p_regenerate_codes
            )
        );

        IF v_old_gender IS NOT NULL THEN
            PERFORM public.write_audit_log(
                'RESET_STUDENT_GENDER',
                'student',
                v_row.id,
                jsonb_build_object('gender', v_old_gender),
                jsonb_build_object(
                    'gender', CASE
                        WHEN v_has_allocation THEN v_old_gender
                        ELSE NULL
                    END
                )
            );
        END IF;

        student_uuid := v_row.id;
        student_number := v_row.student_id;
        student_name := v_row.student_name;
        former_user_id := v_former_user_id;
        new_access_code := v_new_code;
        gender_reset := (v_old_gender IS NOT NULL AND NOT v_has_allocation);
        gender_skipped := (v_old_gender IS NOT NULL AND v_has_allocation);

        RETURN NEXT;

    END LOOP;

END;
$$;


-- ============================================================
-- PERMISSIONS
-- ============================================================

REVOKE ALL ON FUNCTION public.admin_reset_student_onboarding_preview()
    FROM PUBLIC;

REVOKE ALL ON FUNCTION public.admin_reset_student_onboarding(BOOLEAN)
    FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.admin_reset_student_onboarding_preview()
    TO authenticated;

GRANT EXECUTE ON FUNCTION public.admin_reset_student_onboarding(BOOLEAN)
    TO authenticated;



COMMIT;
