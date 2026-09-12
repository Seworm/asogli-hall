BEGIN;

-- ============================================================
-- 012 ALLOCATION INTEGRITY CONSTRAINTS
-- ============================================================
-- A student may have only ONE active allocation.
-- A bed may have only ONE active allocation.
--
-- These are database-level guarantees.
-- ============================================================


-- ------------------------------------------------------------
-- 1. One active allocation per student
-- ------------------------------------------------------------

CREATE UNIQUE INDEX IF NOT EXISTS
    allocations_one_active_per_student_idx
ON public.allocations (student_id)
WHERE status = 'active'::public.allocation_status;


-- ------------------------------------------------------------
-- 2. One active allocation per bed
-- ------------------------------------------------------------

CREATE UNIQUE INDEX IF NOT EXISTS
    allocations_one_active_per_bed_idx
ON public.allocations (bed_id)
WHERE status = 'active'::public.allocation_status;


-- ------------------------------------------------------------
-- 3. Harden transfer_allocation
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.transfer_allocation(
    p_allocation_id UUID,
    p_new_bed_id UUID,
    p_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$

DECLARE
    v_old_allocation public.allocations%ROWTYPE;
    v_student public.students%ROWTYPE;
    v_old_bed public.beds%ROWTYPE;
    v_new_bed public.beds%ROWTYPE;
    v_new_room public.rooms%ROWTYPE;
    v_new_allocation_id UUID;

BEGIN

    -- --------------------------------------------------------
    -- Authentication
    -- --------------------------------------------------------

    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;


    -- --------------------------------------------------------
    -- Lock allocation first
    -- --------------------------------------------------------

    SELECT *
    INTO v_old_allocation
    FROM public.allocations
    WHERE id = p_allocation_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Allocation not found';
    END IF;

    IF v_old_allocation.status
       <> 'active'::public.allocation_status THEN

        RAISE EXCEPTION 'Allocation is not active';
    END IF;


    -- --------------------------------------------------------
    -- Lock student
    --
    -- This is the critical fix.
    --
    -- allocate_bed() also locks the student, so both operations
    -- now serialize correctly.
    -- --------------------------------------------------------

    SELECT *
    INTO v_student
    FROM public.students
    WHERE id = v_old_allocation.student_id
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
            'You are not authorized to transfer this allocation';
    END IF;


    -- --------------------------------------------------------
    -- Lock old bed
    -- --------------------------------------------------------

    SELECT *
    INTO v_old_bed
    FROM public.beds
    WHERE id = v_old_allocation.bed_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Existing bed not found';
    END IF;


    -- --------------------------------------------------------
    -- Lock new bed
    -- --------------------------------------------------------

    SELECT *
    INTO v_new_bed
    FROM public.beds
    WHERE id = p_new_bed_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'New bed not found';
    END IF;

    IF v_new_bed.id = v_old_bed.id THEN
        RAISE EXCEPTION
            'New bed must be different from current bed';
    END IF;

    IF v_new_bed.status
       <> 'available'::public.bed_status THEN

        RAISE EXCEPTION 'New bed is not available';
    END IF;


    -- --------------------------------------------------------
    -- Lock new room
    -- --------------------------------------------------------

    SELECT *
    INTO v_new_room
    FROM public.rooms
    WHERE id = v_new_bed.room_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'New room not found';
    END IF;

    IF v_new_room.status
       <> 'active'::public.room_status THEN

        RAISE EXCEPTION 'New room is not available';
    END IF;


    -- --------------------------------------------------------
    -- Block status
    -- --------------------------------------------------------

    IF NOT EXISTS (
        SELECT 1
        FROM public.blocks
        WHERE id = v_new_room.block_id
          AND is_active = TRUE
    ) THEN

        RAISE EXCEPTION 'New block is inactive';
    END IF;


    -- --------------------------------------------------------
    -- Gender restriction
    -- --------------------------------------------------------

    IF NOT public.room_accepts_gender(
        v_new_room.id,
        v_student.gender
    ) THEN

        RAISE EXCEPTION
            'Student gender is not permitted in the new room';
    END IF;


    -- --------------------------------------------------------
    -- Final active allocation check
    -- --------------------------------------------------------

    IF EXISTS (
        SELECT 1
        FROM public.allocations
        WHERE bed_id = p_new_bed_id
          AND status = 'active'::public.allocation_status
    ) THEN

        RAISE EXCEPTION
            'New bed already has an active allocation';
    END IF;


    -- --------------------------------------------------------
    -- Mark old allocation transferred
    -- --------------------------------------------------------

    UPDATE public.allocations
    SET
        status = 'transferred'::public.allocation_status,
        cancelled_at = NOW(),
        cancellation_reason = 'Transferred to another bed'
    WHERE id = p_allocation_id;


    -- --------------------------------------------------------
    -- Free old bed
    -- --------------------------------------------------------

    UPDATE public.beds
    SET
        status = 'available'::public.bed_status,
        updated_at = NOW()
    WHERE id = v_old_bed.id
      AND status = 'occupied'::public.bed_status;


    -- --------------------------------------------------------
    -- Create new allocation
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
        v_student.id,
        v_new_bed.id,
        'active'::public.allocation_status,
        auth.uid(),
        NOW(),
        p_notes
    )
    RETURNING id
    INTO v_new_allocation_id;


    -- --------------------------------------------------------
    -- Occupy new bed
    -- --------------------------------------------------------

    UPDATE public.beds
    SET
        status = 'occupied'::public.bed_status,
        updated_at = NOW()
    WHERE id = v_new_bed.id;


    -- --------------------------------------------------------
    -- Audit
    -- --------------------------------------------------------

    PERFORM public.write_audit_log(
        'TRANSFER_ALLOCATION',
        'allocation',
        v_new_allocation_id,
        jsonb_build_object(
            'old_allocation_id', v_old_allocation.id,
            'old_bed_id', v_old_bed.id,
            'student_id', v_student.id
        ),
        jsonb_build_object(
            'new_allocation_id', v_new_allocation_id,
            'new_bed_id', v_new_bed.id,
            'student_id', v_student.id
        )
    );


    RETURN v_new_allocation_id;

END;
$function$;


GRANT EXECUTE ON FUNCTION public.transfer_allocation(
    UUID,
    UUID,
    TEXT
)
TO authenticated;


COMMIT;