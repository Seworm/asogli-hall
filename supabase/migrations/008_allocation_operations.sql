```sql
BEGIN;

-- ============================================================
-- ASOGLI HALL ROOM ALLOCATION
-- 008_allocation_operations.sql
--
-- Secure allocation operations
-- ============================================================

-- ============================================================
-- HELPER: CURRENT PROFILE ROLE
-- ============================================================

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT role
    FROM public.profiles
    WHERE id = auth.uid()
      AND is_active = TRUE
    LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;


-- ============================================================
-- HELPER: ADMIN CHECK
-- ============================================================

CREATE OR REPLACE FUNCTION public.is_allocation_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = auth.uid()
          AND is_active = TRUE
          AND role IN ('admin', 'super_admin')
    );
$$;

REVOKE ALL ON FUNCTION public.is_allocation_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_allocation_admin() TO authenticated;


-- ============================================================
-- GET STUDENT ALLOCATION HISTORY
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_student_allocation_history(
    p_student_id UUID
)
RETURNS TABLE (
    id UUID,
    student_id UUID,
    bed_id UUID,
    bed_code TEXT,
    bed_number INTEGER,
    room_id UUID,
    room_code TEXT,
    room_number TEXT,
    floor TEXT,
    block_id UUID,
    block_code TEXT,
    block_name TEXT,
    status public.allocation_status,
    allocated_by UUID,
    allocated_by_name TEXT,
    allocated_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    cancellation_reason TEXT,
    notes TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN

    IF NOT EXISTS (
        SELECT 1
        FROM public.students s
        WHERE s.id = p_student_id
    ) THEN
        RAISE EXCEPTION 'Student not found';
    END IF;

    RETURN QUERY
    SELECT
        a.id,
        a.student_id,
        a.bed_id,
        b.bed_code,
        b.bed_number,
        r.id,
        r.room_code,
        r.room_number,
        r.floor,
        bl.id,
        bl.code,
        bl.name,
        a.status,
        a.allocated_by,
        p.full_name,
        a.allocated_at,
        a.cancelled_at,
        a.cancellation_reason,
        a.notes
    FROM public.allocations a
    JOIN public.beds b
        ON b.id = a.bed_id
    JOIN public.rooms r
        ON r.id = b.room_id
    JOIN public.blocks bl
        ON bl.id = r.block_id
    LEFT JOIN public.profiles p
        ON p.id = a.allocated_by
    WHERE a.student_id = p_student_id
    ORDER BY a.allocated_at DESC;

END;
$$;

REVOKE ALL ON FUNCTION public.get_student_allocation_history(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_student_allocation_history(UUID) TO authenticated;


-- ============================================================
-- GET ROOM OCCUPANTS
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_room_occupants(
    p_room_id UUID
)
RETURNS TABLE (
    bed_id UUID,
    bed_number INTEGER,
    bed_code TEXT,
    bed_status public.bed_status,
    allocation_id UUID,
    student_id UUID,
    public_student_id TEXT,
    student_name TEXT,
    student_gender public.gender_type,
    allocation_status public.allocation_status,
    allocated_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        b.id,
        b.bed_number,
        b.bed_code,
        b.status,
        a.id,
        s.id,
        s.student_id,
        s.student_name,
        s.gender,
        a.status,
        a.allocated_at
    FROM public.beds b
    LEFT JOIN public.allocations a
        ON a.bed_id = b.id
       AND a.status = 'active'
    LEFT JOIN public.students s
        ON s.id = a.student_id
    WHERE b.room_id = p_room_id
    ORDER BY b.bed_number;
$$;

REVOKE ALL ON FUNCTION public.get_room_occupants(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_room_occupants(UUID) TO authenticated;


-- ============================================================
-- ALLOCATE STUDENT TO BED
-- ============================================================

CREATE OR REPLACE FUNCTION public.allocate_student_bed(
    p_student_id UUID,
    p_bed_id UUID,
    p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_actor UUID;
    v_actor_role public.user_role;

    v_student public.students%ROWTYPE;
    v_bed public.beds%ROWTYPE;
    v_room public.rooms%ROWTYPE;
    v_block public.blocks%ROWTYPE;

    v_existing_allocation public.allocations%ROWTYPE;

    v_room_occupied_gender public.gender_type;

    v_allocation_id UUID;
BEGIN

    v_actor := auth.uid();

    IF v_actor IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    SELECT role
    INTO v_actor_role
    FROM public.profiles
    WHERE id = v_actor
      AND is_active = TRUE;

    IF v_actor_role IS NULL THEN
        RAISE EXCEPTION 'Active profile required';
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
    --
    -- Students may allocate themselves.
    -- Admins may allocate any student.
    -- --------------------------------------------------------

    IF v_actor_role = 'student' THEN

        IF v_student.user_id IS DISTINCT FROM v_actor THEN
            RAISE EXCEPTION 'You can only allocate a bed for your own account';
        END IF;

    ELSIF v_actor_role NOT IN ('admin', 'super_admin') THEN

        RAISE EXCEPTION 'You are not authorized to allocate beds';

    END IF;


    -- --------------------------------------------------------
    -- Student eligibility
    -- --------------------------------------------------------

    IF v_student.is_active IS NOT TRUE THEN
        RAISE EXCEPTION 'Student account is inactive';
    END IF;

    IF v_student.eligible IS NOT TRUE THEN
        RAISE EXCEPTION 'Student is not eligible for accommodation';
    END IF;

    IF v_student.gender IS NULL THEN
        RAISE EXCEPTION 'Student gender must be set before allocation';
    END IF;


    -- --------------------------------------------------------
    -- Existing active allocation
    -- --------------------------------------------------------

    SELECT *
    INTO v_existing_allocation
    FROM public.allocations
    WHERE student_id = p_student_id
      AND status = 'active'
    LIMIT 1
    FOR UPDATE;

    IF FOUND THEN
        RAISE EXCEPTION
            'Student already has an active allocation';
    END IF;


    -- --------------------------------------------------------
    -- Lock bed
    -- --------------------------------------------------------

    SELECT *
    INTO v_bed
    FROM public.beds
    WHERE id = p_bed_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Bed not found';
    END IF;

    IF v_bed.status <> 'available' THEN
        RAISE EXCEPTION
            'Bed % is not available',
            v_bed.bed_code;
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

    IF v_room.status <> 'active' THEN
        RAISE EXCEPTION
            'Room % is not available for allocation',
            v_room.room_code;
    END IF;


    -- --------------------------------------------------------
    -- Gender rule
    -- --------------------------------------------------------

    IF v_room.gender_rule = 'male_only'
       AND v_student.gender <> 'male' THEN

        RAISE EXCEPTION
            'This room is restricted to male students';

    END IF;

    IF v_room.gender_rule = 'female_only'
       AND v_student.gender <> 'female' THEN

        RAISE EXCEPTION
            'This room is restricted to female students';

    END IF;


    -- --------------------------------------------------------
    -- Existing occupants must have compatible gender
    -- --------------------------------------------------------

    SELECT s.gender
    INTO v_room_occupied_gender
    FROM public.allocations a
    JOIN public.students s
      ON s.id = a.student_id
    JOIN public.beds ob
      ON ob.id = a.bed_id
    WHERE ob.room_id = v_room.id
      AND a.status = 'active'
      AND s.gender IS NOT NULL
    LIMIT 1;

    IF v_room_occupied_gender IS NOT NULL
       AND v_room_occupied_gender <> v_student.gender THEN

        RAISE EXCEPTION
            'Students of different genders cannot share the same room';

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
        v_actor,
        NOW(),
        p_notes
    )
    RETURNING id
    INTO v_allocation_id;


    -- --------------------------------------------------------
    -- Mark bed occupied
    -- --------------------------------------------------------

    UPDATE public.beds
    SET
        status = 'occupied',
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
        v_actor,
        'allocation.created',
        'allocation',
        v_allocation_id,
        jsonb_build_object(
            'student_id', p_student_id,
            'bed_id', p_bed_id,
            'bed_code', v_bed.bed_code,
            'room_code', v_room.room_code,
            'room_number', v_room.room_number,
            'block_code', v_block.code
        )
    );


    RETURN jsonb_build_object(
        'success', TRUE,
        'allocation_id', v_allocation_id,
        'student_id', p_student_id,
        'bed_id', p_bed_id,
        'bed_code', v_bed.bed_code,
        'room_code', v_room.room_code,
        'room_number', v_room.room_number,
        'block_code', v_block.code
    );

EXCEPTION
    WHEN unique_violation THEN
        RAISE EXCEPTION
            'Allocation conflict. The student or bed was allocated elsewhere. Please refresh and try again.';
END;
$$;

REVOKE ALL ON FUNCTION public.allocate_student_bed(UUID, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.allocate_student_bed(UUID, UUID, TEXT) TO authenticated;


-- ============================================================
-- TRANSFER STUDENT TO ANOTHER BED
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
AS $$
DECLARE
    v_actor UUID;
    v_actor_role public.user_role;

    v_student public.students%ROWTYPE;

    v_old_allocation public.allocations%ROWTYPE;
    v_old_bed public.beds%ROWTYPE;

    v_new_bed public.beds%ROWTYPE;
    v_new_room public.rooms%ROWTYPE;
    v_new_block public.blocks%ROWTYPE;

    v_room_occupied_gender public.gender_type;

    v_new_allocation UUID;
BEGIN

    v_actor := auth.uid();

    IF v_actor IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    SELECT role
    INTO v_actor_role
    FROM public.profiles
    WHERE id = v_actor
      AND is_active = TRUE;

    IF v_actor_role NOT IN ('admin', 'super_admin') THEN
        RAISE EXCEPTION 'Only administrators can transfer allocations';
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

    IF v_student.is_active IS NOT TRUE THEN
        RAISE EXCEPTION 'Student account is inactive';
    END IF;

    IF v_student.eligible IS NOT TRUE THEN
        RAISE EXCEPTION 'Student is not eligible for accommodation';
    END IF;

    IF v_student.gender IS NULL THEN
        RAISE EXCEPTION 'Student gender must be set before transfer';
    END IF;


    -- --------------------------------------------------------
    -- Current allocation
    -- --------------------------------------------------------

    SELECT *
    INTO v_old_allocation
    FROM public.allocations
    WHERE student_id = p_student_id
      AND status = 'active'
    LIMIT 1
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION
            'Student does not have an active allocation';
    END IF;


    IF v_old_allocation.bed_id = p_new_bed_id THEN
        RAISE EXCEPTION
            'The selected bed is already the student''s current bed';
    END IF;


    -- --------------------------------------------------------
    -- Old bed
    -- --------------------------------------------------------

    SELECT *
    INTO v_old_bed
    FROM public.beds
    WHERE id = v_old_allocation.bed_id
    FOR UPDATE;


    -- --------------------------------------------------------
    -- New bed
    -- --------------------------------------------------------

    SELECT *
    INTO v_new_bed
    FROM public.beds
    WHERE id = p_new_bed_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'New bed not found';
    END IF;

    IF v_new_bed.status <> 'available' THEN
        RAISE EXCEPTION
            'Selected bed % is not available',
            v_new_bed.bed_code;
    END IF;


    -- --------------------------------------------------------
    -- New room
    -- --------------------------------------------------------

    SELECT *
    INTO v_new_room
    FROM public.rooms
    WHERE id = v_new_bed.room_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'New room not found';
    END IF;

    IF v_new_room.status <> 'active' THEN
        RAISE EXCEPTION
            'Selected room is not available for allocation';
    END IF;


    -- --------------------------------------------------------
    -- Gender restriction
    -- --------------------------------------------------------

    IF v_new_room.gender_rule = 'male_only'
       AND v_student.gender <> 'male' THEN

        RAISE EXCEPTION
            'This room is restricted to male students';

    END IF;

    IF v_new_room.gender_rule = 'female_only'
       AND v_student.gender <> 'female' THEN

        RAISE EXCEPTION
            'This room is restricted to female students';

    END IF;


    -- --------------------------------------------------------
    -- Existing room occupants
    -- --------------------------------------------------------

    SELECT s.gender
    INTO v_room_occupied_gender
    FROM public.allocations a
    JOIN public.students s
      ON s.id = a.student_id
    JOIN public.beds b
      ON b.id = a.bed_id
    WHERE b.room_id = v_new_room.id
      AND a.status = 'active'
      AND s.gender IS NOT NULL
    LIMIT 1;

    IF v_room_occupied_gender IS NOT NULL
       AND v_room_occupied_gender <> v_student.gender THEN

        RAISE EXCEPTION
            'Students of different genders cannot share the same room';

    END IF;


    -- --------------------------------------------------------
    -- New block
    -- --------------------------------------------------------

    SELECT *
    INTO v_new_block
    FROM public.blocks
    WHERE id = v_new_room.block_id;


    -- --------------------------------------------------------
    -- Close old allocation
    -- --------------------------------------------------------

    UPDATE public.allocations
    SET
        status = 'transferred',
        cancelled_at = NOW(),
        cancellation_reason = 'Transferred to another bed',
        updated_at = NOW()
    WHERE id = v_old_allocation.id;


    -- --------------------------------------------------------
    -- Release old bed
    -- --------------------------------------------------------

    UPDATE public.beds
    SET
        status = 'available',
        updated_at = NOW()
    WHERE id = v_old_bed.id;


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
        p_student_id,
        p_new_bed_id,
        'active',
        v_actor,
        NOW(),
        p_notes
    )
    RETURNING id
    INTO v_new_allocation;


    -- --------------------------------------------------------
    -- Occupy new bed
    -- --------------------------------------------------------

    UPDATE public.beds
    SET
        status = 'occupied',
        updated_at = NOW()
    WHERE id = p_new_bed_id;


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
        v_actor,
        'allocation.transferred',
        'allocation',
        v_new_allocation,
        jsonb_build_object(
            'student_id', p_student_id,
            'old_allocation_id', v_old_allocation.id,
            'old_bed_id', v_old_bed.id,
            'new_bed_id', p_new_bed_id,
            'new_bed_code', v_new_bed.bed_code,
            'new_room_code', v_new_room.room_code,
            'new_block_code', v_new_block.code
        )
    );


    RETURN jsonb_build_object(
        'success', TRUE,
        'allocation_id', v_new_allocation,
        'student_id', p_student_id,
        'bed_id', p_new_bed_id,
        'bed_code', v_new_bed.bed_code,
        'room_code', v_new_room.room_code,
        'room_number', v_new_room.room_number,
        'block_code', v_new_block.code
    );

EXCEPTION
    WHEN unique_violation THEN
        RAISE EXCEPTION
            'Allocation conflict. Please refresh and try again.';
END;
$$;

REVOKE ALL ON FUNCTION public.transfer_student(UUID, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.transfer_student(UUID, UUID, TEXT) TO authenticated;


-- ============================================================
-- CANCEL STUDENT ALLOCATION
-- ============================================================

CREATE OR REPLACE FUNCTION public.cancel_student_allocation(
    p_student_id UUID,
    p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_actor UUID;
    v_actor_role public.user_role;

    v_student public.students%ROWTYPE;
    v_allocation public.allocations%ROWTYPE;
    v_bed public.beds%ROWTYPE;
BEGIN

    v_actor := auth.uid();

    IF v_actor IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    SELECT role
    INTO v_actor_role
    FROM public.profiles
    WHERE id = v_actor
      AND is_active = TRUE;

    IF v_actor_role NOT IN ('admin', 'super_admin') THEN
        RAISE EXCEPTION 'Only administrators can cancel allocations';
    END IF;


    SELECT *
    INTO v_student
    FROM public.students
    WHERE id = p_student_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Student not found';
    END IF;


    SELECT *
    INTO v_allocation
    FROM public.allocations
    WHERE student_id = p_student_id
      AND status = 'active'
    LIMIT 1
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION
            'Student does not have an active allocation';
    END IF;


    SELECT *
    INTO v_bed
    FROM public.beds
    WHERE id = v_allocation.bed_id
    FOR UPDATE;


    UPDATE public.allocations
    SET
        status = 'cancelled',
        cancelled_at = NOW(),
        cancellation_reason = COALESCE(
            NULLIF(BTRIM(p_reason), ''),
            'Allocation cancelled by administrator'
        ),
        updated_at = NOW()
    WHERE id = v_allocation.id;


    UPDATE public.beds
    SET
        status = 'available',
        updated_at = NOW()
    WHERE id = v_allocation.bed_id;


    INSERT INTO public.audit_logs (
        actor_id,
        action,
        entity_type,
        entity_id,
        metadata
    )
    VALUES (
        v_actor,
        'allocation.cancelled',
        'allocation',
        v_allocation.id,
        jsonb_build_object(
            'student_id', p_student_id,
            'bed_id', v_allocation.bed_id,
            'bed_code', v_bed.bed_code,
            'reason', COALESCE(
                NULLIF(BTRIM(p_reason), ''),
                'Allocation cancelled by administrator'
            )
        )
    );


    RETURN jsonb_build_object(
        'success', TRUE,
        'allocation_id', v_allocation.id,
        'student_id', p_student_id,
        'bed_id', v_allocation.bed_id
    );

END;
$$;

REVOKE ALL ON FUNCTION public.cancel_student_allocation(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cancel_student_allocation(UUID, TEXT) TO authenticated;


-- ============================================================
-- ADMIN STUDENT DETAILS
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_student_details(
    p_student_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_student JSONB;
    v_allocation JSONB;
    v_history JSONB;
BEGIN

    SELECT to_jsonb(s)
    INTO v_student
    FROM public.students s
    WHERE s.id = p_student_id;

    IF v_student IS NULL THEN
        RAISE EXCEPTION 'Student not found';
    END IF;


    SELECT COALESCE(
        jsonb_agg(to_jsonb(h) ORDER BY h.allocated_at DESC),
        '[]'::JSONB
    )
    INTO v_history
    FROM public.get_student_allocation_history(p_student_id) h;


    SELECT to_jsonb(h)
    INTO v_allocation
    FROM public.get_student_allocation_history(p_student_id) h
    WHERE h.status = 'active'
    ORDER BY h.allocated_at DESC
    LIMIT 1;


    RETURN jsonb_build_object(
        'student', v_student,
        'current_allocation', COALESCE(v_allocation, 'null'::JSONB),
        'allocation_history', v_history
    );

END;
$$;

REVOKE ALL ON FUNCTION public.get_student_details(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_student_details(UUID) TO authenticated;


COMMIT;
```