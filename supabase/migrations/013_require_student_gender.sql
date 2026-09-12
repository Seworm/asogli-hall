CREATE OR REPLACE FUNCTION public.allocate_bed(
    p_student_id UUID,
    p_bed_id UUID,
    p_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$

DECLARE
    v_allocation_id UUID;
    v_student public.students%ROWTYPE;
    v_bed public.beds%ROWTYPE;
    v_room public.rooms%ROWTYPE;
    v_block public.blocks%ROWTYPE;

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
            'You are not authorized to allocate this student';
    END IF;


    -- --------------------------------------------------------
    -- Student state
    -- --------------------------------------------------------

    IF NOT v_student.is_active THEN
        RAISE EXCEPTION 'Student account is inactive';
    END IF;

    IF NOT v_student.eligible THEN
        RAISE EXCEPTION 'Student is not eligible for accommodation';
    END IF;


    -- --------------------------------------------------------
    -- Gender is mandatory
    -- --------------------------------------------------------

    IF v_student.gender IS NULL THEN
        RAISE EXCEPTION
            'Gender must be completed before room allocation';
    END IF;


    -- --------------------------------------------------------
    -- Lock requested bed
    -- --------------------------------------------------------

    SELECT *
    INTO v_bed
    FROM public.beds
    WHERE id = p_bed_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Bed not found';
    END IF;


    IF v_bed.status <> 'available'::public.bed_status THEN
        RAISE EXCEPTION 'Bed is no longer available';
    END IF;


    -- --------------------------------------------------------
    -- Lock room
    -- --------------------------------------------------------

    SELECT *
    INTO v_room
    FROM public.rooms
    WHERE id = v_bed.room_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Room not found';
    END IF;


    IF v_room.status <> 'active'::public.room_status THEN
        RAISE EXCEPTION
            'Room is not available for allocation';
    END IF;


    -- --------------------------------------------------------
    -- Gender restriction
    -- --------------------------------------------------------

    IF NOT public.room_accepts_gender(
        v_room.id,
        v_student.gender
    ) THEN

        RAISE EXCEPTION
            'Student gender is not permitted in this room';
    END IF;


    -- --------------------------------------------------------
    -- Block
    -- --------------------------------------------------------

    SELECT *
    INTO v_block
    FROM public.blocks
    WHERE id = v_room.block_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Block not found';
    END IF;


    IF NOT v_block.is_active THEN
        RAISE EXCEPTION 'Block is inactive';
    END IF;


    -- --------------------------------------------------------
    -- Existing allocation
    -- --------------------------------------------------------

    IF EXISTS (
        SELECT 1
        FROM public.allocations a
        WHERE a.student_id = p_student_id
          AND a.status = 'active'::public.allocation_status
    ) THEN

        RAISE EXCEPTION
            'Student already has an active allocation';
    END IF;


    -- --------------------------------------------------------
    -- Final bed allocation check
    -- --------------------------------------------------------

    IF EXISTS (
        SELECT 1
        FROM public.allocations a
        WHERE a.bed_id = p_bed_id
          AND a.status = 'active'::public.allocation_status
    ) THEN

        RAISE EXCEPTION
            'Bed already has an active allocation';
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
        'active'::public.allocation_status,
        auth.uid(),
        NOW(),
        p_notes
    )
    RETURNING id
    INTO v_allocation_id;


    -- --------------------------------------------------------
    -- Occupy bed
    -- --------------------------------------------------------

    UPDATE public.beds
    SET
        status = 'occupied'::public.bed_status,
        updated_at = NOW()
    WHERE id = p_bed_id;


    -- --------------------------------------------------------
    -- Audit
    -- --------------------------------------------------------

    PERFORM public.write_audit_log(
        'ALLOCATE_BED',
        'allocation',
        v_allocation_id,
        NULL,
        jsonb_build_object(
            'allocation_id', v_allocation_id,
            'student_id', p_student_id,
            'bed_id', p_bed_id,
            'room_id', v_room.id,
            'block_id', v_block.id,
            'actor_id', auth.uid()
        )
    );


    RETURN v_allocation_id;

END;
$function$;

GRANT EXECUTE ON FUNCTION public.allocate_bed(UUID, UUID, TEXT)
TO authenticated;