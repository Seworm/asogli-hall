BEGIN;

-- ============================================================
-- ASOGLI HALL ROOM ALLOCATION
-- 020_harden_canonical_allocation_operations.sql
--
-- Purpose:
--   Harden the already-deployed canonical allocation operations.
--
-- Fixes:
--   1. Correct cancel_student_allocation() audit logging.
--   2. Make transfer bed locking deterministic to reduce
--      deadlock risk during concurrent transfers.
--
-- Canonical API:
--   allocate_student_bed()
--   transfer_student()
--   cancel_student_allocation()
--
-- Legacy functions remain untouched.
-- ============================================================


-- ============================================================
-- 1. HARDEN TRANSFER
-- ============================================================

CREATE OR REPLACE FUNCTION public.transfer_student(
    p_student_id UUID,
    p_new_bed_id UUID,
    p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$

DECLARE
    v_actor UUID;
    v_actor_role public.user_role;

    v_student public.students%ROWTYPE;

    v_old_allocation public.allocations%ROWTYPE;
    v_old_bed public.beds%ROWTYPE;

    v_new_bed public.beds%ROWTYPE;
    v_new_room public.rooms%ROWTYPE;
    v_new_block public.blocks%ROWTYPE;

    v_occupant_gender public.gender_type;

    v_new_allocation UUID;

BEGIN

    -- ========================================================
    -- Authentication
    -- ========================================================

    v_actor := auth.uid();

    IF v_actor IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;


    -- ========================================================
    -- Administrator authorization
    -- ========================================================

    SELECT p.role
    INTO v_actor_role
    FROM public.profiles p
    WHERE p.id = v_actor
      AND p.is_active = TRUE;

    IF v_actor_role IS NULL THEN
        RAISE EXCEPTION 'Active user profile not found';
    END IF;

    IF v_actor_role NOT IN ('admin', 'super_admin') THEN
        RAISE EXCEPTION
            'Only administrators can transfer allocations';
    END IF;


    -- ========================================================
    -- Lock student
    -- ========================================================

    SELECT *
    INTO v_student
    FROM public.students
    WHERE id = p_student_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Student not found';
    END IF;

    IF v_student.is_active IS NOT TRUE THEN
        RAISE EXCEPTION 'Student account is inactive';
    END IF;

    IF v_student.eligible IS NOT TRUE THEN
        RAISE EXCEPTION
            'Student is not eligible for accommodation';
    END IF;


    -- ========================================================
    -- Require completed activation
    -- ========================================================

    IF v_student.user_id IS NULL
       OR v_student.access_code_used IS NOT TRUE
       OR v_student.activated_at IS NULL THEN

        RAISE EXCEPTION
            'Student has not completed account activation';
    END IF;


    -- ========================================================
    -- Require gender
    -- ========================================================

    IF v_student.gender IS NULL THEN
        RAISE EXCEPTION
            'Student gender must be set before transfer';
    END IF;


    -- ========================================================
    -- Lock current active allocation
    -- ========================================================

    SELECT *
    INTO v_old_allocation
    FROM public.allocations
    WHERE student_id = p_student_id
      AND status = 'active'::public.allocation_status
    LIMIT 1
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION
            'Student does not have an active allocation';
    END IF;


    -- ========================================================
    -- Prevent same-bed transfer
    -- ========================================================

    IF v_old_allocation.bed_id = p_new_bed_id THEN
        RAISE EXCEPTION
            'The selected bed is already the student''s current bed';
    END IF;


    -- ========================================================
    -- Lock both beds in deterministic UUID order.
    --
    -- This reduces deadlock risk when concurrent transfers
    -- involve the same pair of beds in opposite directions.
    -- ========================================================

    IF v_old_allocation.bed_id < p_new_bed_id THEN

        SELECT *
        INTO v_old_bed
        FROM public.beds
        WHERE id = v_old_allocation.bed_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Existing bed not found';
        END IF;


        SELECT *
        INTO v_new_bed
        FROM public.beds
        WHERE id = p_new_bed_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Destination bed not found';
        END IF;

    ELSE

        SELECT *
        INTO v_new_bed
        FROM public.beds
        WHERE id = p_new_bed_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Destination bed not found';
        END IF;


        SELECT *
        INTO v_old_bed
        FROM public.beds
        WHERE id = v_old_allocation.bed_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Existing bed not found';
        END IF;

    END IF;


    -- ========================================================
    -- Destination bed availability
    -- ========================================================

    IF v_new_bed.status <> 'available'::public.bed_status THEN
        RAISE EXCEPTION
            'The selected destination bed is no longer available';
    END IF;


    -- ========================================================
    -- Lock destination room
    -- ========================================================

    SELECT *
    INTO v_new_room
    FROM public.rooms
    WHERE id = v_new_bed.room_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Destination room not found';
    END IF;

    IF v_new_room.status <> 'active'::public.room_status THEN
        RAISE EXCEPTION
            'The destination room is not available for allocation';
    END IF;


    -- ========================================================
    -- Lock destination block
    -- ========================================================

    SELECT *
    INTO v_new_block
    FROM public.blocks
    WHERE id = v_new_room.block_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Destination block not found';
    END IF;

    IF v_new_block.is_active IS NOT TRUE THEN
        RAISE EXCEPTION
            'The destination block is inactive';
    END IF;


    -- ========================================================
    -- Room gender rule
    -- ========================================================

    IF NOT public.room_accepts_gender(
        v_new_room.id,
        v_student.gender
    ) THEN

        RAISE EXCEPTION
            'Student gender is not permitted in the destination room';

    END IF;


    -- ========================================================
    -- Existing destination occupants
    -- ========================================================

    SELECT s.gender
    INTO v_occupant_gender
    FROM public.allocations a
    JOIN public.students s
      ON s.id = a.student_id
    JOIN public.beds b
      ON b.id = a.bed_id
    WHERE a.status = 'active'::public.allocation_status
      AND b.room_id = v_new_room.id
      AND s.gender IS NOT NULL
      AND s.id <> p_student_id
    LIMIT 1;

    IF v_occupant_gender IS NOT NULL
       AND v_occupant_gender <> v_student.gender THEN

        RAISE EXCEPTION
            'Students of different genders cannot share the same room';

    END IF;


    -- ========================================================
    -- Destination reservation
    -- ========================================================

    IF EXISTS (
        SELECT 1
        FROM public.reservations r
        WHERE (
                r.bed_id = v_new_bed.id
                OR r.room_id = v_new_room.id
              )
          AND (
                r.reserved_until IS NULL
                OR r.reserved_until > NOW()
              )
    ) THEN

        RAISE EXCEPTION
            'The destination bed or room is currently reserved';

    END IF;


    -- ========================================================
    -- Final active allocation check
    -- ========================================================

    IF EXISTS (
        SELECT 1
        FROM public.allocations a
        WHERE a.bed_id = v_new_bed.id
          AND a.status = 'active'::public.allocation_status
    ) THEN

        RAISE EXCEPTION
            'The destination bed already has an active allocation';

    END IF;


    -- ========================================================
    -- Close old allocation
    -- ========================================================

    UPDATE public.allocations
    SET
        status = 'transferred'::public.allocation_status,
        cancelled_at = NOW(),
        cancellation_reason = 'Transferred to another bed',
        updated_at = NOW()
    WHERE id = v_old_allocation.id;


    -- ========================================================
    -- Release old bed
    -- ========================================================

    UPDATE public.beds
    SET
        status = 'available'::public.bed_status,
        updated_at = NOW()
    WHERE id = v_old_bed.id;


    -- ========================================================
    -- Create new allocation
    -- ========================================================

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
        v_new_bed.id,
        'active'::public.allocation_status,
        v_actor,
        NOW(),
        NULLIF(BTRIM(p_notes), '')
    )
    RETURNING id
    INTO v_new_allocation;


    -- ========================================================
    -- Occupy destination bed
    -- ========================================================

    UPDATE public.beds
    SET
        status = 'occupied'::public.bed_status,
        updated_at = NOW()
    WHERE id = v_new_bed.id;


    -- ========================================================
    -- Audit
    -- ========================================================

    PERFORM public.write_audit_log(
        'allocation.transferred',
        'allocation',
        v_new_allocation,
        jsonb_build_object(
            'old_allocation_id', v_old_allocation.id,
            'old_bed_id', v_old_bed.id,
            'old_bed_code', v_old_bed.bed_code,
            'student_id', p_student_id
        ),
        jsonb_build_object(
            'new_allocation_id', v_new_allocation,
            'new_bed_id', v_new_bed.id,
            'new_bed_code', v_new_bed.bed_code,
            'new_room_code', v_new_room.room_code,
            'new_block_code', v_new_block.code,
            'student_id', p_student_id
        )
    );


    RETURN jsonb_build_object(
        'success', TRUE,
        'allocation_id', v_new_allocation,
        'student_id', p_student_id,
        'bed_id', v_new_bed.id,
        'bed_code', v_new_bed.bed_code,
        'room_code', v_new_room.room_code,
        'room_number', v_new_room.room_number,
        'block_code', v_new_block.code
    );

EXCEPTION
    WHEN unique_violation THEN
        RAISE EXCEPTION
            'Allocation conflict. Please refresh and try again';
END;

$function$;


REVOKE ALL
ON FUNCTION public.transfer_student(UUID, UUID, TEXT)
FROM PUBLIC;

GRANT EXECUTE
ON FUNCTION public.transfer_student(UUID, UUID, TEXT)
TO authenticated;


-- ============================================================
-- 2. FIX CANCELLATION AUDIT LOGGING
-- ============================================================

CREATE OR REPLACE FUNCTION public.cancel_student_allocation(
    p_student_id UUID,
    p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$

DECLARE
    v_actor UUID;
    v_actor_role public.user_role;

    v_student public.students%ROWTYPE;
    v_allocation public.allocations%ROWTYPE;
    v_bed public.beds%ROWTYPE;

    v_reason TEXT;

BEGIN

    -- ========================================================
    -- Authentication
    -- ========================================================

    v_actor := auth.uid();

    IF v_actor IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;


    -- ========================================================
    -- Administrator authorization
    -- ========================================================

    SELECT p.role
    INTO v_actor_role
    FROM public.profiles p
    WHERE p.id = v_actor
      AND p.is_active = TRUE;

    IF v_actor_role IS NULL THEN
        RAISE EXCEPTION 'Active user profile not found';
    END IF;

    IF v_actor_role NOT IN ('admin', 'super_admin') THEN
        RAISE EXCEPTION
            'Only administrators can cancel allocations';
    END IF;


    -- ========================================================
    -- Lock student
    -- ========================================================

    SELECT *
    INTO v_student
    FROM public.students
    WHERE id = p_student_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Student not found';
    END IF;


    -- ========================================================
    -- Lock active allocation
    -- ========================================================

    SELECT *
    INTO v_allocation
    FROM public.allocations
    WHERE student_id = p_student_id
      AND status = 'active'::public.allocation_status
    LIMIT 1
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION
            'Student does not have an active allocation';
    END IF;


    -- ========================================================
    -- Lock allocated bed
    -- ========================================================

    SELECT *
    INTO v_bed
    FROM public.beds
    WHERE id = v_allocation.bed_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Allocated bed not found';
    END IF;


    -- ========================================================
    -- Normalize cancellation reason
    -- ========================================================

    v_reason := COALESCE(
        NULLIF(BTRIM(p_reason), ''),
        'Allocation cancelled by administrator'
    );


    -- ========================================================
    -- Cancel allocation
    -- ========================================================

    UPDATE public.allocations
    SET
        status = 'cancelled'::public.allocation_status,
        cancelled_at = NOW(),
        cancellation_reason = v_reason,
        updated_at = NOW()
    WHERE id = v_allocation.id;


    -- ========================================================
    -- Release bed
    -- ========================================================

    UPDATE public.beds
    SET
        status = 'available'::public.bed_status,
        updated_at = NOW()
    WHERE id = v_bed.id;


    -- ========================================================
    -- Audit
    --
    -- IMPORTANT:
    -- write_audit_log() requires FIVE parameters:
    --   action
    --   entity_type
    --   entity_id
    --   old_data
    --   new_data
    -- ========================================================

    PERFORM public.write_audit_log(
        'allocation.cancelled',
        'allocation',
        v_allocation.id,
        jsonb_build_object(
            'student_id', p_student_id,
            'bed_id', v_bed.id,
            'bed_code', v_bed.bed_code,
            'status', 'active'
        ),
        jsonb_build_object(
            'student_id', p_student_id,
            'bed_id', v_bed.id,
            'bed_code', v_bed.bed_code,
            'status', 'cancelled',
            'reason', v_reason
        )
    );


    RETURN jsonb_build_object(
        'success', TRUE,
        'allocation_id', v_allocation.id,
        'student_id', p_student_id,
        'bed_id', v_bed.id
    );

END;

$function$;


REVOKE ALL
ON FUNCTION public.cancel_student_allocation(UUID, TEXT)
FROM PUBLIC;

GRANT EXECUTE
ON FUNCTION public.cancel_student_allocation(UUID, TEXT)
TO authenticated;


COMMIT;