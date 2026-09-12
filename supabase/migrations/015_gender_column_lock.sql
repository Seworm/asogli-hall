BEGIN;

-- Students must change gender through the controlled RPC.
-- This prevents direct client-side UPDATEs to students.gender.
REVOKE UPDATE (gender)
ON public.students
FROM authenticated;

COMMIT;