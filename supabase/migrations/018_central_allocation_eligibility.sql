BEGIN;

-- ============================================================
-- ASOGLI HALL ROOM ALLOCATION
-- 018_central_allocation_eligibility.sql
--
-- Central eligibility engine for bed allocation.
--
-- Purpose:
--   One authoritative database function determines whether a
--   student can currently receive a particular bed.
--
-- The UI must NOT reproduce these rules as its source of truth.
-- The database remains authoritative.
-- ============================================================


-- ============================================================
-- 1. RESULT TYPE
-- ============================================================

DROP TYPE IF EXISTS public.allocation_eligibility_result CASCADE;

CREATE TYPE public.allocation_eligibility_result AS (
    allowed BOOLEAN,
    code TEXT,
    message TEXT,
    student_id UUID,
    bed_id UUID,
    room_id UUID,
    block_id UUID
);


-- ============================================================
-- 2. CENTRAL ELIGIBILITY FUNCTION
-- ============================================================

CREATE OR REPLACE FUNCTION public.check_allocation_eligibility(
    p_student_id UUID,
    p_bed_id UUID
)
RETURNS public.allocation_eligibility_result
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_student public.students%ROWTYPE;
    v_bed public.beds%ROWTYPE;
    v_room public.rooms%ROWTYPE;
    v_block public.blocks%ROWTYPE;

    v_existing_allocation UUID;
    v_occupant_gender public.gender_type;

    v_actor_role public.user_role;
    v_actor_student_id UUID;

    v_result public.allocation_eligibility_result;
BEGIN

    -- --------------------------------------------------------
    -- Authenticate caller
    -- --------------------------------------------------------

    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;


    -- --------------------------------------------------------
    -- Determine caller role
    -- --------------------------------------------------------

    SELECT p.role
    INTO v_actor_role
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.is_active = TRUE;

    IF v_actor_role IS NULL THEN
        RAISE EXCEPTION 'Active user profile not found';
    END IF;


    -- --------------------------------------------------------
    -- Determine caller's student record, if applicable
    -- --------------------------------------------------------

    SELECT s.id
    INTO v_actor_student_id
    FROM public.students s
    WHERE s.user_id = auth.uid()
    LIMIT 1;


    -- --------------------------------------------------------
    -- Load student
    -- --------------------------------------------------------

    SELECT *
    INTO v_student
    FROM public.students
    WHERE id = p_student_id;

    IF NOT FOUND THEN
        RETURN (
            FALSE,
            'STUDENT_NOT_FOUND',
            'Student record was not found.',
            p_student_id,
            p_bed_id,
            NULL,
            NULL
        );
    END IF;


    -- --------------------------------------------------------
    -- Permission
    --
    -- Students may check their own eligibility.
    -- Admins may check any student.
    -- --------------------------------------------------------

    IF v_actor_role = 'student'
       AND v_actor_student_id IS DISTINCT FROM p_student_id THEN

        RETURN (
            FALSE,
            'NOT_AUTHORIZED',
            'You are not authorized to allocate a bed for this student.',
            p_student_id,
            p_bed_id,
            NULL,
            NULL
        );

    ELSIF v_actor_role NOT IN ('student', 'admin', 'super_admin') THEN

        RETURN (
            FALSE,
            'NOT_AUTHORIZED',
            'Your account does not have allocation privileges.',
            p_student_id,
            p_bed_id,
            NULL,
            NULL
        );

    END IF;


    -- --------------------------------------------------------
    -- Student status
    -- --------------------------------------------------------

    IF v_student.is_active IS NOT TRUE THEN
        RETURN (
            FALSE,
            'STUDENT_INACTIVE',
            'This student account is inactive.',
            p_student_id,
            p_bed_id,
            NULL,
            NULL
        );
    END IF;


    -- --------------------------------------------------------
    -- Eligibility
    -- --------------------------------------------------------

    IF v_student.eligible IS NOT TRUE THEN
        RETURN (
            FALSE,
            'STUDENT_INELIGIBLE',
            'This student is currently not eligible for accommodation.',
            p_student_id,
            p_bed_id,
            NULL,
            NULL
        );
    END IF;


    -- --------------------------------------------------------
    -- Activation
    --
    -- A student should complete the official activation process
    -- before receiving accommodation.
    -- --------------------------------------------------------

    IF v_student.user_id IS NULL
       OR v_student.access_code_used IS NOT TRUE
       OR v_student.activated_at IS NULL THEN

        RETURN (
            FALSE,
            'STUDENT_NOT_ACTIVATED',
            'This student has not completed account activation.',
            p_student_id,
            p_bed_id,
            NULL,
            NULL
        );
    END IF;


    -- --------------------------------------------------------
    -- Gender
    -- --------------------------------------------------------

    IF v_student.gender IS NULL THEN
        RETURN (
            FALSE,
            'GENDER_REQUIRED',
            'Student gender must be set before accommodation can be allocated.',
            p_student_id,
            p_bed_id,
            NULL,
            NULL
        );
    END IF;


    -- --------------------------------------------------------
    -- Existing active allocation
    -- --------------------------------------------------------

    SELECT a.id
    INTO v_existing_allocation
    FROM public.allocations a
    WHERE a.student_id = p_student_id
      AND a.status = 'active'
    LIMIT 1;

    IF v_existing_allocation IS NOT NULL THEN
        RETURN (
            FALSE,
            'ALREADY_ALLOCATED',
            'This student already has an active accommodation allocation.',
            p_student_id,
            p_bed_id,
            NULL,
            NULL
        );
    END IF;


    -- --------------------------------------------------------
    -- Load bed
    -- --------------------------------------------------------

    SELECT *
    INTO v_bed
    FROM public.beds
    WHERE id = p_bed_id;

    IF NOT FOUND THEN
        RETURN (
            FALSE,
            'BED_NOT_FOUND',
            'The selected bed was not found.',
            p_student_id,
            p_bed_id,
            NULL,
            NULL
        );
    END IF;


    -- --------------------------------------------------------
    -- Bed availability
    -- --------------------------------------------------------

    IF v_bed.status <> 'available' THEN
        RETURN (
            FALSE,
            'BED_UNAVAILABLE',
            'The selected bed is not currently available.',
            p_student_id,
            p_bed_id,
            v_bed.room_id,
            NULL
        );
    END IF;


    -- --------------------------------------------------------
    -- Load room
    -- --------------------------------------------------------

    SELECT *
    INTO v_room
    FROM public.rooms
    WHERE id = v_bed.room_id;

    IF NOT FOUND THEN
        RETURN (
            FALSE,
            'ROOM_NOT_FOUND',
            'The room associated with this bed was not found.',
            p_student_id,
            p_bed_id,
            v_bed.room_id,
            NULL
        );
    END IF;


    -- --------------------------------------------------------
    -- Load block
    -- --------------------------------------------------------

    SELECT *
    INTO v_block
    FROM public.blocks
    WHERE id = v_room.block_id;

    IF NOT FOUND THEN
        RETURN (
            FALSE,
            'BLOCK_NOT_FOUND',
            'The block associated with this room was not found.',
            p_student_id,
            p_bed_id,
            v_room.id,
            NULL
        );
    END IF;


    -- --------------------------------------------------------
    -- Room status
    -- --------------------------------------------------------

    IF v_room.status <> 'active' THEN
        RETURN (
            FALSE,
            'ROOM_UNAVAILABLE',
            'The selected room is not currently available for allocation.',
            p_student_id,
            p_bed_id,
            v_room.id,
            v_block.id
        );
    END IF;


    -- --------------------------------------------------------
    -- Block status
    -- --------------------------------------------------------

    IF v_block.is_active IS NOT TRUE THEN
        RETURN (
            FALSE,
            'BLOCK_INACTIVE',
            'The selected hall block is currently inactive.',
            p_student_id,
            p_bed_id,
            v_room.id,
            v_block.id
        );
    END IF;


    -- --------------------------------------------------------
    -- Room gender rule
    -- --------------------------------------------------------

    IF v_room.gender_rule = 'male_only'
       AND v_student.gender <> 'male' THEN

        RETURN (
            FALSE,
            'ROOM_GENDER_MISMATCH',
            'This room is restricted to male students.',
            p_student_id,
            p_bed_id,
            v_room.id,
            v_block.id
        );

    ELSIF v_room.gender_rule = 'female_only'
       AND v_student.gender <> 'female' THEN

        RETURN (
            FALSE,
            'ROOM_GENDER_MISMATCH',
            'This room is restricted to female students.',
            p_student_id,
            p_bed_id,
            v_room.id,
            v_block.id
        );

    END IF;


    -- --------------------------------------------------------
    -- Existing room occupants
    --
    -- We determine the gender of active occupants through the
    -- allocations table, not merely beds.status.
    -- --------------------------------------------------------

    SELECT s.gender
    INTO v_occupant_gender
    FROM public.allocations a
    JOIN public.students s
      ON s.id = a.student_id
    JOIN public.beds b
      ON b.id = a.bed_id
    WHERE a.status = 'active'
      AND b.room_id = v_room.id
      AND s.gender IS NOT NULL
      AND s.id <> p_student_id
    LIMIT 1;

    IF v_occupant_gender IS NOT NULL
       AND v_occupant_gender <> v_student.gender THEN

        RETURN (
            FALSE,
            'ROOM_GENDER_CONFLICT',
            'This room already contains a student of a different gender.',
            p_student_id,
            p_bed_id,
            v_room.id,
            v_block.id
        );
    END IF;


    -- --------------------------------------------------------
    -- Reservation conflict
    --
    -- A reservation may target either the selected bed or the
    -- selected room.
    --
    -- A reservation with no expiry, or an expiry in the future,
    -- is treated as active.
    -- --------------------------------------------------------

    IF EXISTS (
        SELECT 1
        FROM public.reservations r
        WHERE (
                r.bed_id = p_bed_id
                OR r.room_id = v_room.id
              )
          AND (
                r.reserved_until IS NULL
                OR r.reserved_until > NOW()
              )
    ) THEN

        RETURN (
            FALSE,
            'RESERVED',
            'The selected bed or room is currently reserved.',
            p_student_id,
            p_bed_id,
            v_room.id,
            v_block.id
        );
    END IF;


    -- --------------------------------------------------------
    -- Successful result
    -- --------------------------------------------------------

    v_result.allowed := TRUE;
    v_result.code := 'ELIGIBLE';
    v_result.message := 'Student is eligible for allocation to this bed.';
    v_result.student_id := p_student_id;
    v_result.bed_id := p_bed_id;
    v_result.room_id := v_room.id;
    v_result.block_id := v_block.id;

    RETURN v_result;

END;
$$;


-- ============================================================
-- 3. PERMISSIONS
-- ============================================================

REVOKE ALL
ON FUNCTION public.check_allocation_eligibility(UUID, UUID)
FROM PUBLIC;

GRANT EXECUTE
ON FUNCTION public.check_allocation_eligibility(UUID, UUID)
TO authenticated;


-- ============================================================
-- 4. UPDATE ALLOCATION RPC
--
-- The allocation operation now calls the central eligibility
-- engine before performing the actual mutation.
-- ============================================================

CREATE OR REPLACE FUNCTION public.allocate_student_bed(
    p_student_id UUID,
    p_bed_id UUID,
    p_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_actor_role public.user_role;
    v_actor_student_id UUID;

    v_check public.allocation_eligibility_result;

    v_allocation_id UUID;
    v_old_bed_id UUID;
BEGIN

    -- --------------------------------------------------------
    -- Authentication
    -- --------------------------------------------------------

    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;


    -- --------------------------------------------------------
    -- Active profile
    -- --------------------------------------------------------

    SELECT p.role
    INTO v_actor_role
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.is_active = TRUE;

    IF v_actor_role IS NULL THEN
        RAISE EXCEPTION 'Active user profile not found';
    END IF;


    -- --------------------------------------------------------
    -- Student identity
    -- --------------------------------------------------------

    SELECT s.id
    INTO v_actor_student_id
    FROM public.students s
    WHERE s.user_id = auth.uid()
    LIMIT 1;


    -- --------------------------------------------------------
    -- Permission
    -- --------------------------------------------------------

    IF v_actor_role = 'student'
       AND v_actor_student_id IS DISTINCT FROM p_student_id THEN

        RAISE EXCEPTION 'You can only allocate accommodation for your own student account';

    ELSIF v_actor_role NOT IN ('student', 'admin', 'super_admin') THEN

        RAISE EXCEPTION 'You are not authorized to allocate accommodation';

    END IF;


    -- --------------------------------------------------------
    -- Central eligibility check
    -- --------------------------------------------------------

    SELECT *
    INTO v_check
    FROM public.check_allocation_eligibility(
        p_student_id,
        p_bed_id
    );

    IF v_check.allowed IS NOT TRUE THEN
        RAISE EXCEPTION '% [%]',
            v_check.message,
            v_check.code;
    END IF;


    -- --------------------------------------------------------
    -- Lock selected bed
    --
    -- Prevents two concurrent allocation attempts from safely
    -- selecting the same bed.
    -- --------------------------------------------------------

    SELECT b.id
    INTO v_old_bed_id
    FROM public.beds b
    WHERE b.id = p_bed_id
    FOR UPDATE;

    IF v_old_bed_id IS NULL THEN
        RAISE EXCEPTION 'Selected bed no longer exists';
    END IF;


    -- --------------------------------------------------------
    -- Re-check availability after acquiring the lock
    -- --------------------------------------------------------

    IF NOT EXISTS (
        SELECT 1
        FROM public.beds b
        WHERE b.id = p_bed_id
          AND b.status = 'available'
    ) THEN
        RAISE EXCEPTION 'The selected bed has just been allocated to another student';
    END IF;


    -- --------------------------------------------------------
    -- Create allocation
    -- --------------------------------------------------------

    INSERT INTO public.allocations (
        student_id,
        bed_id,
        status,
        allocated_by,
        allocated_at,
        notes
    )
    VALUES (
        p_student_id,
        p_bed_id,
        'active',
        auth.uid(),
        NOW(),
        NULLIF(TRIM(p_notes), '')
    )
    RETURNING id
    INTO v_allocation_id;


    -- --------------------------------------------------------
    -- Mark bed occupied
    -- --------------------------------------------------------

    UPDATE public.beds
    SET status = 'occupied',
        updated_at = NOW()
    WHERE id = p_bed_id;


    -- --------------------------------------------------------
    -- Audit
    -- --------------------------------------------------------

    INSERT INTO public.audit_logs (
        actor_id,
        action,
        entity_type,
        entity_id,
        metadata
    )
    VALUES (
        auth.uid(),
        'allocation_created',
        'allocation',
        v_allocation_id,
        jsonb_build_object(
            'student_id', p_student_id,
            'bed_id', p_bed_id,
            'room_id', v_check.room_id,
            'block_id', v_check.block_id,
            'notes', NULLIF(TRIM(p_notes), '')
        )
    );


    RETURN v_allocation_id;


EXCEPTION
    WHEN unique_violation THEN

        RAISE EXCEPTION
            'Allocation conflict: the student or selected bed already has an active allocation';

END;
$$;


-- ============================================================
-- 5. PERMISSIONS FOR UPDATED ALLOCATION RPC
-- ============================================================

REVOKE ALL
ON FUNCTION public.allocate_student_bed(UUID, UUID, TEXT)
FROM PUBLIC;

GRANT EXECUTE
ON FUNCTION public.allocate_student_bed(UUID, UUID, TEXT)
TO authenticated;


COMMIT;
