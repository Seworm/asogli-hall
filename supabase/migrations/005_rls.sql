BEGIN;

-- ============================================================
-- HELPER FUNCTIONS
-- ============================================================

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.role
  FROM public.profiles p
  WHERE p.id = auth.uid()
  LIMIT 1;
$$;


CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    public.current_user_role() IN (
      'admin'::public.user_role,
      'super_admin'::public.user_role
    ),
    FALSE
  );
$$;


CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    public.current_user_role() = 'super_admin'::public.user_role,
    FALSE
  );
$$;


-- ============================================================
-- ENABLE RLS
-- ============================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.beds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- PROFILES
-- ============================================================

DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
DROP POLICY IF EXISTS profiles_select_admin ON public.profiles;
DROP POLICY IF EXISTS profiles_update_super_admin ON public.profiles;

CREATE POLICY profiles_select_own
ON public.profiles
FOR SELECT
TO authenticated
USING (
  id = auth.uid()
);

CREATE POLICY profiles_select_admin
ON public.profiles
FOR SELECT
TO authenticated
USING (
  public.is_admin()
);

CREATE POLICY profiles_update_super_admin
ON public.profiles
FOR UPDATE
TO authenticated
USING (
  public.is_super_admin()
)
WITH CHECK (
  public.is_super_admin()
);


-- ============================================================
-- STUDENTS
-- ============================================================

DROP POLICY IF EXISTS students_select_own ON public.students;
DROP POLICY IF EXISTS students_admin_select ON public.students;
DROP POLICY IF EXISTS students_admin_insert ON public.students;
DROP POLICY IF EXISTS students_admin_update ON public.students;
DROP POLICY IF EXISTS students_super_admin_delete ON public.students;

CREATE POLICY students_select_own
ON public.students
FOR SELECT
TO authenticated
USING (
  user_id = auth.uid()
);

CREATE POLICY students_admin_select
ON public.students
FOR SELECT
TO authenticated
USING (
  public.is_admin()
);

CREATE POLICY students_admin_insert
ON public.students
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_admin()
);

CREATE POLICY students_admin_update
ON public.students
FOR UPDATE
TO authenticated
USING (
  public.is_admin()
)
WITH CHECK (
  public.is_admin()
);

CREATE POLICY students_super_admin_delete
ON public.students
FOR DELETE
TO authenticated
USING (
  public.is_super_admin()
);


-- ============================================================
-- BLOCKS
-- ============================================================

DROP POLICY IF EXISTS blocks_authenticated_select ON public.blocks;
DROP POLICY IF EXISTS blocks_admin_insert ON public.blocks;
DROP POLICY IF EXISTS blocks_admin_update ON public.blocks;
DROP POLICY IF EXISTS blocks_admin_delete ON public.blocks;

CREATE POLICY blocks_authenticated_select
ON public.blocks
FOR SELECT
TO authenticated
USING (
  is_active = TRUE
  OR public.is_admin()
);

CREATE POLICY blocks_admin_insert
ON public.blocks
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_admin()
);

CREATE POLICY blocks_admin_update
ON public.blocks
FOR UPDATE
TO authenticated
USING (
  public.is_admin()
)
WITH CHECK (
  public.is_admin()
);

CREATE POLICY blocks_admin_delete
ON public.blocks
FOR DELETE
TO authenticated
USING (
  public.is_admin()
);


-- ============================================================
-- ROOMS
-- ============================================================

DROP POLICY IF EXISTS rooms_authenticated_select ON public.rooms;
DROP POLICY IF EXISTS rooms_admin_insert ON public.rooms;
DROP POLICY IF EXISTS rooms_admin_update ON public.rooms;
DROP POLICY IF EXISTS rooms_admin_delete ON public.rooms;

CREATE POLICY rooms_authenticated_select
ON public.rooms
FOR SELECT
TO authenticated
USING (
  TRUE
);

CREATE POLICY rooms_admin_insert
ON public.rooms
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_admin()
);

CREATE POLICY rooms_admin_update
ON public.rooms
FOR UPDATE
TO authenticated
USING (
  public.is_admin()
)
WITH CHECK (
  public.is_admin()
);

CREATE POLICY rooms_admin_delete
ON public.rooms
FOR DELETE
TO authenticated
USING (
  public.is_admin()
);


-- ============================================================
-- BEDS
-- ============================================================

DROP POLICY IF EXISTS beds_authenticated_select ON public.beds;
DROP POLICY IF EXISTS beds_admin_insert ON public.beds;
DROP POLICY IF EXISTS beds_admin_update ON public.beds;
DROP POLICY IF EXISTS beds_admin_delete ON public.beds;

CREATE POLICY beds_authenticated_select
ON public.beds
FOR SELECT
TO authenticated
USING (
  TRUE
);

CREATE POLICY beds_admin_insert
ON public.beds
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_admin()
);

CREATE POLICY beds_admin_update
ON public.beds
FOR UPDATE
TO authenticated
USING (
  public.is_admin()
)
WITH CHECK (
  public.is_admin()
);

CREATE POLICY beds_admin_delete
ON public.beds
FOR DELETE
TO authenticated
USING (
  public.is_admin()
);


-- ============================================================
-- RESERVATIONS
-- ============================================================

DROP POLICY IF EXISTS reservations_admin_select ON public.reservations;
DROP POLICY IF EXISTS reservations_admin_insert ON public.reservations;
DROP POLICY IF EXISTS reservations_admin_update ON public.reservations;
DROP POLICY IF EXISTS reservations_admin_delete ON public.reservations;

CREATE POLICY reservations_admin_select
ON public.reservations
FOR SELECT
TO authenticated
USING (
  public.is_admin()
);

CREATE POLICY reservations_admin_insert
ON public.reservations
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_admin()
);

CREATE POLICY reservations_admin_update
ON public.reservations
FOR UPDATE
TO authenticated
USING (
  public.is_admin()
)
WITH CHECK (
  public.is_admin()
);

CREATE POLICY reservations_admin_delete
ON public.reservations
FOR DELETE
TO authenticated
USING (
  public.is_admin()
);


-- ============================================================
-- ALLOCATIONS
-- Direct INSERT/UPDATE/DELETE is deliberately NOT permitted.
--
-- All allocation changes will go through SECURITY DEFINER
-- database functions in migration 006.
-- ============================================================

DROP POLICY IF EXISTS allocations_select_own ON public.allocations;
DROP POLICY IF EXISTS allocations_admin_select ON public.allocations;

CREATE POLICY allocations_select_own
ON public.allocations
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.students s
    WHERE s.id = allocations.student_id
      AND s.user_id = auth.uid()
  )
);

CREATE POLICY allocations_admin_select
ON public.allocations
FOR SELECT
TO authenticated
USING (
  public.is_admin()
);


-- ============================================================
-- AUDIT LOGS
-- ============================================================

DROP POLICY IF EXISTS audit_logs_admin_select ON public.audit_logs;

CREATE POLICY audit_logs_admin_select
ON public.audit_logs
FOR SELECT
TO authenticated
USING (
  public.is_admin()
);


-- ============================================================
-- GRANTS
-- ============================================================

GRANT EXECUTE ON FUNCTION public.current_user_role()
TO authenticated;

GRANT EXECUTE ON FUNCTION public.is_admin()
TO authenticated;

GRANT EXECUTE ON FUNCTION public.is_super_admin()
TO authenticated;


COMMIT;