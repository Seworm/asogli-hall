BEGIN;

CREATE OR REPLACE FUNCTION public.my_roommates()
RETURNS TABLE (
  allocation_id UUID,
  student_uuid UUID,
  student_number TEXT,
  student_name TEXT,
  level TEXT,
  programme TEXT,
  bed_number INTEGER,
  room_id UUID,
  room_code TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_student_id UUID;
  v_room_id UUID;
BEGIN
  /*
    Identify the currently authenticated student.
  */
  SELECT s.id
  INTO v_student_id
  FROM public.students s
  WHERE s.user_id = auth.uid()
    AND s.is_active = TRUE
  LIMIT 1;

  IF v_student_id IS NULL THEN
    RETURN;
  END IF;

  /*
    Find the room in which the student currently has
    an active allocation.
  */
  SELECT b.room_id
  INTO v_room_id
  FROM public.allocations a
  JOIN public.beds b
    ON b.id = a.bed_id
  WHERE a.student_id = v_student_id
    AND a.status = 'active'
  LIMIT 1;

  IF v_room_id IS NULL THEN
    RETURN;
  END IF;

  /*
    Return only active occupants of the student's room.
    No phone numbers, emails, or other private information.
  */
  RETURN QUERY
  SELECT
    a.id AS allocation_id,
    s.id AS student_uuid,
    s.student_id AS student_number,
    s.student_name,
    s.level::TEXT,
    s.programme,
    b.bed_number,
    r.id AS room_id,
    r.room_code
  FROM public.allocations a
  JOIN public.students s
    ON s.id = a.student_id
  JOIN public.beds b
    ON b.id = a.bed_id
  JOIN public.rooms r
    ON r.id = b.room_id
  WHERE a.status = 'active'
    AND b.room_id = v_room_id
    AND s.is_active = TRUE
  ORDER BY b.bed_number;

END;
$$;

REVOKE ALL ON FUNCTION public.my_roommates() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.my_roommates()
TO authenticated;

COMMIT;