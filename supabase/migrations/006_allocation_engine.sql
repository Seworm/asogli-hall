BEGIN;

-- ============================================================
-- 006 ALLOCATION ENGINE
-- ============================================================
-- All allocation mutations happen through SECURITY DEFINER
-- functions. Clients do not receive direct INSERT/UPDATE/DELETE
-- access to allocations.
--
-- Rules:
--   1. One active allocation per student.
--   2. One active allocation per bed.
--   3. Student gender must satisfy room gender rule.
--   4. Reserved/maintenance/inactive rooms cannot be allocated.
--   5. Unavailable beds cannot be allocated.
--   6. Bed status is synchronized with allocation status.
--   7. Every mutation is audited.
-- ============================================================


-- ============================================================
-- COMMON AUDIT FUNCTION
-- ============================================================

CREATE OR REPLACE FUNCTION public.write_audit_log(
  p_action TEXT,
  p_entity_type TEXT,
  p_entity_id UUID,
  p_old_data JSONB DEFAULT NULL,
  p_new_data JSONB DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id UUID;
BEGIN
  INSERT INTO public.audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    old_data,
    new_data
  )
  VALUES (
    auth.uid(),
    p_action,
    p_entity_type,
    p_entity_id,
    p_old_data,
    p_new_data
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;


-- ============================================================
-- CHECK WHETHER A ROOM CAN ACCEPT A STUDENT
-- ============================================================

CREATE OR REPLACE FUNCTION public.room_accepts_gender(
  p_room_id UUID,
  p_gender public.gender_type
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN r.gender_rule = 'any' THEN TRUE
    WHEN r.gender_rule = 'male_only'
      THEN p_gender = 'male'::public.gender_type
    WHEN r.gender_rule = 'female_only'
      THEN p_gender = 'female'::public.gender_type
    ELSE FALSE
  END
  FROM public.rooms r
  WHERE r.id = p_room_id;
$$;


-- ============================================================
-- GET AVAILABLE BEDS
-- ============================================================
-- This is a read function for the student/admin interface.
--
-- Students can use this instead of querying reservations or
-- allocation internals directly.
-- ============================================================

CREATE OR REPLACE FUNCTION public.available_beds(
  p_block_code TEXT DEFAULT NULL,
  p_gender public.gender_type DEFAULT NULL
)
RETURNS TABLE (
  bed_id UUID,
  room_id UUID,
  block_code TEXT,
  block_name TEXT,
  room_number TEXT,
  bed_number INTEGER,
  room_gender_rule public.room_gender_rule,
  capacity INTEGER
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    b.id AS bed_id,
    r.id AS room_id,
    bl.code AS block_code,
    bl.name AS block_name,
    r.room_number,
    b.bed_number,
    r.gender_rule,
    r.capacity
  FROM public.beds b
  JOIN public.rooms r
    ON r.id = b.room_id
  JOIN public.blocks bl
    ON bl.id = r.block_id
  WHERE
    bl.is_active = TRUE
    AND r.status = 'active'::public.room_status
    AND b.status = 'available'::public.bed_status
    AND (
      p_block_code IS NULL
      OR bl.code = UPPER(p_block_code)
    )
    AND (
      p_gender IS NULL
      OR public.room_accepts_gender(r.id, p_gender)
    )
  ORDER BY
    bl.code,
    r.room_number,
    b.bed_number;
$$;


-- ============================================================
-- CREATE ALLOCATION
-- ============================================================
-- Atomic allocation transaction.
--
-- p_student_id:
--   Student receiving the bed.
--
-- p_bed_id:
--   Bed being requested.
--
-- Only admins or the student themselves may allocate.
-- ============================================================

CREATE OR REPLACE FUNCTION public.allocate_bed(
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
  v_allocation_id UUID;
  v_student public.students%ROWTYPE;
  v_bed public.beds%ROWTYPE;
  v_room public.rooms%ROWTYPE;
  v_block public.blocks%ROWTYPE;
BEGIN

  -- ----------------------------------------------------------
  -- Authentication
  -- ----------------------------------------------------------

  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;


  -- ----------------------------------------------------------
  -- Authorization
  -- ----------------------------------------------------------

  SELECT *
  INTO v_student
  FROM public.students
  WHERE id = p_student_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Student not found';
  END IF;

  IF NOT public.is_admin()
     AND v_student.user_id <> auth.uid() THEN
    RAISE EXCEPTION 'You are not authorized to allocate this student';
  END IF;


  -- ----------------------------------------------------------
  -- Student eligibility
  -- ----------------------------------------------------------

  IF NOT v_student.is_active THEN
    RAISE EXCEPTION 'Student account is inactive';
  END IF;


  -- ----------------------------------------------------------
  -- Lock the requested bed
  -- ----------------------------------------------------------
  -- FOR UPDATE makes concurrent allocation attempts wait.
  -- After the first transaction commits, the second transaction
  -- sees the new bed status and fails safely.
  -- ----------------------------------------------------------

  SELECT *
  INTO v_bed
  FROM public.beds
  WHERE id = p_bed_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bed not found';
  END IF;


  -- ----------------------------------------------------------
  -- Bed availability
  -- ----------------------------------------------------------

  IF v_bed.status <> 'available'::public.bed_status THEN
    RAISE EXCEPTION 'Bed is no longer available';
  END IF;


  -- ----------------------------------------------------------
  -- Lock and inspect room
  -- ----------------------------------------------------------

  SELECT *
  INTO v_room
  FROM public.rooms
  WHERE id = v_bed.room_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Room not found';
  END IF;


  -- ----------------------------------------------------------
  -- Room status
  -- ----------------------------------------------------------

  IF v_room.status <> 'active'::public.room_status THEN
    RAISE EXCEPTION 'Room is not available for allocation';
  END IF;


  -- ----------------------------------------------------------
  -- Gender restriction
  -- ----------------------------------------------------------

  IF NOT public.room_accepts_gender(
    v_room.id,
    v_student.gender
  ) THEN
    RAISE EXCEPTION
      'Student gender is not permitted in this room';
  END IF;


  -- ----------------------------------------------------------
  -- Block
  -- ----------------------------------------------------------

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


  -- ----------------------------------------------------------
  -- Existing active allocation
  -- ----------------------------------------------------------

  IF EXISTS (
    SELECT 1
    FROM public.allocations a
    WHERE a.student_id = p_student_id
      AND a.status = 'active'::public.allocation_status
  ) THEN
    RAISE EXCEPTION 'Student already has an active allocation';
  END IF;


  -- ----------------------------------------------------------
  -- Final bed verification
  -- ----------------------------------------------------------

  IF EXISTS (
    SELECT 1
    FROM public.allocations a
    WHERE a.bed_id = p_bed_id
      AND a.status = 'active'::public.allocation_status
  ) THEN
    RAISE EXCEPTION 'Bed already has an active allocation';
  END IF;


  -- ----------------------------------------------------------
  -- Create allocation
  -- ----------------------------------------------------------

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
  RETURNING id INTO v_allocation_id;


  -- ----------------------------------------------------------
  -- Mark bed occupied
  -- ----------------------------------------------------------

  UPDATE public.beds
  SET status = 'occupied'::public.bed_status,
      updated_at = NOW()
  WHERE id = p_bed_id;


  -- ----------------------------------------------------------
  -- Audit
  -- ----------------------------------------------------------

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
$$;


-- ============================================================
-- CANCEL ALLOCATION
-- ============================================================

CREATE OR REPLACE FUNCTION public.cancel_allocation(
  p_allocation_id UUID,
  p_reason TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_allocation public.allocations%ROWTYPE;
BEGIN

  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT *
  INTO v_allocation
  FROM public.allocations
  WHERE id = p_allocation_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Allocation not found';
  END IF;

  IF v_allocation.status <> 'active'::public.allocation_status THEN
    RAISE EXCEPTION 'Allocation is not active';
  END IF;

  -- Only admins may cancel another person's allocation.
  -- Students may cancel their own allocation.
  IF NOT public.is_admin() THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.students s
      WHERE s.id = v_allocation.student_id
        AND s.user_id = auth.uid()
    ) THEN
      RAISE EXCEPTION 'You are not authorized to cancel this allocation';
    END IF;
  END IF;

  IF p_reason IS NULL OR BTRIM(p_reason) = '' THEN
    RAISE EXCEPTION 'Cancellation reason is required';
  END IF;


  UPDATE public.allocations
  SET
    status = 'cancelled'::public.allocation_status,
    cancelled_at = NOW(),
    cancellation_reason = BTRIM(p_reason)
  WHERE id = p_allocation_id;


  UPDATE public.beds
  SET
    status = 'available'::public.bed_status,
    updated_at = NOW()
  WHERE id = v_allocation.bed_id
    AND status = 'occupied'::public.bed_status;


  PERFORM public.write_audit_log(
    'CANCEL_ALLOCATION',
    'allocation',
    p_allocation_id,
    jsonb_build_object(
      'allocation_id', v_allocation.id,
      'student_id', v_allocation.student_id,
      'bed_id', v_allocation.bed_id,
      'status', v_allocation.status
    ),
    jsonb_build_object(
      'allocation_id', v_allocation.id,
      'status', 'cancelled',
      'cancelled_at', NOW(),
      'cancellation_reason', BTRIM(p_reason)
    )
  );


  RETURN TRUE;
END;
$$;


-- ============================================================
-- TRANSFER STUDENT TO ANOTHER BED
-- ============================================================
-- Transfer is treated as one atomic transaction:
--
-- old bed -> available
-- old allocation -> transferred
-- new allocation -> active
-- new bed -> occupied
--
-- If any step fails, PostgreSQL rolls everything back.
-- ============================================================

CREATE OR REPLACE FUNCTION public.transfer_allocation(
  p_allocation_id UUID,
  p_new_bed_id UUID,
  p_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old_allocation public.allocations%ROWTYPE;
  v_student public.students%ROWTYPE;
  v_old_bed public.beds%ROWTYPE;
  v_new_bed public.beds%ROWTYPE;
  v_new_room public.rooms%ROWTYPE;
  v_new_allocation_id UUID;
BEGIN

  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;


  -- ----------------------------------------------------------
  -- Lock old allocation
  -- ----------------------------------------------------------

  SELECT *
  INTO v_old_allocation
  FROM public.allocations
  WHERE id = p_allocation_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Allocation not found';
  END IF;

  IF v_old_allocation.status <> 'active'::public.allocation_status THEN
    RAISE EXCEPTION 'Allocation is not active';
  END IF;


  -- ----------------------------------------------------------
  -- Authorization
  -- ----------------------------------------------------------

  SELECT *
  INTO v_student
  FROM public.students
  WHERE id = v_old_allocation.student_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Student not found';
  END IF;

  IF NOT public.is_admin()
     AND v_student.user_id <> auth.uid() THEN
    RAISE EXCEPTION 'You are not authorized to transfer this allocation';
  END IF;


  -- ----------------------------------------------------------
  -- Lock old bed
  -- ----------------------------------------------------------

  SELECT *
  INTO v_old_bed
  FROM public.beds
  WHERE id = v_old_allocation.bed_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Existing bed not found';
  END IF;


  -- ----------------------------------------------------------
  -- Lock new bed
  -- ----------------------------------------------------------

  SELECT *
  INTO v_new_bed
  FROM public.beds
  WHERE id = p_new_bed_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'New bed not found';
  END IF;

  IF v_new_bed.id = v_old_bed.id THEN
    RAISE EXCEPTION 'New bed must be different from current bed';
  END IF;

  IF v_new_bed.status <> 'available'::public.bed_status THEN
    RAISE EXCEPTION 'New bed is not available';
  END IF;


  -- ----------------------------------------------------------
  -- Lock new room
  -- ----------------------------------------------------------

  SELECT *
  INTO v_new_room
  FROM public.rooms
  WHERE id = v_new_bed.room_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'New room not found';
  END IF;

  IF v_new_room.status <> 'active'::public.room_status THEN
    RAISE EXCEPTION 'New room is not available';
  END IF;


  -- ----------------------------------------------------------
  -- Gender restriction
  -- ----------------------------------------------------------

  IF NOT public.room_accepts_gender(
    v_new_room.id,
    v_student.gender
  ) THEN
    RAISE EXCEPTION
      'Student gender is not permitted in the new room';
  END IF;


  -- ----------------------------------------------------------
  -- Verify new bed is not already actively allocated
  -- ----------------------------------------------------------

  IF EXISTS (
    SELECT 1
    FROM public.allocations a
    WHERE a.bed_id = p_new_bed_id
      AND a.status = 'active'::public.allocation_status
  ) THEN
    RAISE EXCEPTION 'New bed already has an active allocation';
  END IF;


  -- ----------------------------------------------------------
  -- Transfer old allocation
  -- ----------------------------------------------------------

  UPDATE public.allocations
  SET
    status = 'transferred'::public.allocation_status,
    cancelled_at = NOW(),
    cancellation_reason = 'Transferred to another bed'
  WHERE id = p_allocation_id;


  -- ----------------------------------------------------------
  -- Free old bed
  -- ----------------------------------------------------------

  UPDATE public.beds
  SET
    status = 'available'::public.bed_status,
    updated_at = NOW()
  WHERE id = v_old_bed.id;


  -- ----------------------------------------------------------
  -- Create new allocation
  -- ----------------------------------------------------------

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
  RETURNING id INTO v_new_allocation_id;


  -- ----------------------------------------------------------
  -- Occupy new bed
  -- ----------------------------------------------------------

  UPDATE public.beds
  SET
    status = 'occupied'::public.bed_status,
    updated_at = NOW()
  WHERE id = v_new_bed.id;


  -- ----------------------------------------------------------
  -- Audit
  -- ----------------------------------------------------------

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
$$;


-- ============================================================
-- GET CURRENT STUDENT ALLOCATION
-- ============================================================

CREATE OR REPLACE FUNCTION public.my_allocation()
RETURNS TABLE (
  allocation_id UUID,
  student_id UUID,
  student_number TEXT,
  student_name TEXT,
  gender public.gender_type,
  bed_id UUID,
  bed_number INTEGER,
  room_id UUID,
  room_number TEXT,
  block_code TEXT,
  block_name TEXT,
  allocated_at TIMESTAMPTZ,
  status public.allocation_status
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    a.id AS allocation_id,
    s.id AS student_id,
    s.student_id AS student_number,
    s.student_name AS student_name,
    s.gender,
    b.id AS bed_id,
    b.bed_number,
    r.id AS room_id,
    r.room_number,
    bl.code AS block_code,
    bl.name AS block_name,
    a.allocated_at,
    a.status
  FROM public.allocations a
  JOIN public.students s
    ON s.id = a.student_id
  JOIN public.beds b
    ON b.id = a.bed_id
  JOIN public.rooms r
    ON r.id = b.room_id
  JOIN public.blocks bl
    ON bl.id = r.block_id
  WHERE
    s.user_id = auth.uid()
    AND a.status = 'active'::public.allocation_status
  LIMIT 1;
$$;


-- ============================================================
-- ADMIN ALLOCATION REPORT
-- ============================================================

CREATE OR REPLACE FUNCTION public.admin_allocations()
RETURNS TABLE (
  allocation_id UUID,
  student_id UUID,
  student_number TEXT,
  student_name TEXT,
  gender public.gender_type,
  bed_id UUID,
  bed_number INTEGER,
  room_id UUID,
  room_number TEXT,
  block_code TEXT,
  block_name TEXT,
  allocated_at TIMESTAMPTZ,
  status public.allocation_status
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
  a.id AS allocation_id,
  s.id AS student_id,
  s.student_id AS student_number,
  s.student_name AS student_name,
  s.gender,
  b.id AS bed_id,
  b.bed_number,
  r.id AS room_id,
  r.room_number,
  bl.code AS block_code,
  bl.name AS block_name,
  a.allocated_at,
  a.status
  FROM public.allocations a
  JOIN public.students s
    ON s.id = a.student_id
  JOIN public.beds b
    ON b.id = a.bed_id
  JOIN public.rooms r
    ON r.id = b.room_id
  JOIN public.blocks bl
    ON bl.id = r.block_id
  WHERE public.is_admin()
  ORDER BY
    bl.code,
    r.room_number,
    b.bed_number;
$$;


-- ============================================================
-- FUNCTION GRANTS
-- ============================================================

GRANT EXECUTE ON FUNCTION public.write_audit_log(
  TEXT,
  TEXT,
  UUID,
  JSONB,
  JSONB
) TO authenticated;

GRANT EXECUTE ON FUNCTION public.room_accepts_gender(
  UUID,
  public.gender_type
) TO authenticated;

GRANT EXECUTE ON FUNCTION public.available_beds(
  TEXT,
  public.gender_type
) TO authenticated;

GRANT EXECUTE ON FUNCTION public.allocate_bed(
  UUID,
  UUID,
  TEXT
) TO authenticated;

GRANT EXECUTE ON FUNCTION public.cancel_allocation(
  UUID,
  TEXT
) TO authenticated;

GRANT EXECUTE ON FUNCTION public.transfer_allocation(
  UUID,
  UUID,
  TEXT
) TO authenticated;

GRANT EXECUTE ON FUNCTION public.my_allocation()
TO authenticated;

GRANT EXECUTE ON FUNCTION public.admin_allocations()
TO authenticated;


COMMIT;