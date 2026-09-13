BEGIN;

-- ============================================================
-- 023 FIX ADMIN ALLOCATION CURRENT STATE
-- ============================================================
-- admin_allocations() should return only CURRENT active
-- allocations. Historical rows remain in public.allocations
-- for audit/history purposes.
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
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        a.id AS allocation_id,
        s.id AS student_id,
        s.student_id AS student_number,
        s.student_name,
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
      AND a.status = 'active'::public.allocation_status
    ORDER BY
        bl.code,
        r.room_number,
        b.bed_number;
$$;

REVOKE ALL ON FUNCTION public.admin_allocations() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.admin_allocations()
    TO authenticated;

COMMIT;