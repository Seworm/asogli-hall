-- ============================================================
-- ASOGLI HALL ALLOCATION INTEGRITY TESTS
-- ============================================================
-- These tests are designed to be run manually in Supabase SQL
-- Editor using the correct Asogli Hall project.
--
-- They inspect the system and test constraints without
-- deliberately corrupting production data.
-- ============================================================


-- ============================================================
-- TEST 1: ONE ACTIVE ALLOCATION PER STUDENT
-- ============================================================

SELECT
    student_id,
    COUNT(*) AS active_allocations
FROM public.allocations
WHERE status = 'active'
GROUP BY student_id
HAVING COUNT(*) > 1;


-- EXPECTED:
-- 0 rows


-- ============================================================
-- TEST 2: ONE ACTIVE ALLOCATION PER BED
-- ============================================================

SELECT
    bed_id,
    COUNT(*) AS active_allocations
FROM public.allocations
WHERE status = 'active'
GROUP BY bed_id
HAVING COUNT(*) > 1;


-- EXPECTED:
-- 0 rows


-- ============================================================
-- TEST 3: EVERY ACTIVE ALLOCATION HAS AN OCCUPIED BED
-- ============================================================

SELECT
    a.id AS allocation_id,
    a.student_id,
    a.bed_id,
    b.status AS bed_status
FROM public.allocations a
JOIN public.beds b
    ON b.id = a.bed_id
WHERE a.status = 'active'
  AND b.status <> 'occupied';


-- EXPECTED:
-- 0 rows


-- ============================================================
-- TEST 4: EVERY OCCUPIED BED HAS AN ACTIVE ALLOCATION
-- ============================================================

SELECT
    b.id AS bed_id,
    b.bed_code,
    b.status
FROM public.beds b
LEFT JOIN public.allocations a
    ON a.bed_id = b.id
   AND a.status = 'active'
WHERE b.status = 'occupied'
  AND a.id IS NULL;


-- EXPECTED:
-- 0 rows


-- ============================================================
-- TEST 5: ACTIVE ALLOCATIONS MUST BELONG TO ACTIVE ROOMS
-- ============================================================

SELECT
    a.id AS allocation_id,
    r.room_code,
    r.status AS room_status
FROM public.allocations a
JOIN public.beds b
    ON b.id = a.bed_id
JOIN public.rooms r
    ON r.id = b.room_id
WHERE a.status = 'active'
  AND r.status <> 'active';


-- EXPECTED:
-- 0 rows


-- ============================================================
-- TEST 6: ACTIVE ALLOCATIONS MUST BELONG TO ACTIVE BLOCKS
-- ============================================================

SELECT
    a.id AS allocation_id,
    bl.code AS block_code,
    bl.is_active
FROM public.allocations a
JOIN public.beds b
    ON b.id = a.bed_id
JOIN public.rooms r
    ON r.id = b.room_id
JOIN public.blocks bl
    ON bl.id = r.block_id
WHERE a.status = 'active'
  AND bl.is_active = FALSE;


-- EXPECTED:
-- 0 rows


-- ============================================================
-- TEST 7: AVAILABLE BEDS MUST NOT BE IN UNAVAILABLE ROOMS
-- ============================================================

SELECT
    b.id AS bed_id,
    b.bed_code,
    r.room_code,
    r.status AS room_status
FROM public.beds b
JOIN public.rooms r
    ON r.id = b.room_id
WHERE b.status = 'available'
  AND r.status <> 'active';


-- EXPECTED:
-- 0 rows


-- ============================================================
-- TEST 8: AVAILABLE_BEDS() MUST AGREE WITH ACTUAL DATABASE
-- ============================================================

SELECT
    COUNT(*) AS rpc_available_beds
FROM public.available_beds(NULL, NULL);


SELECT
    COUNT(*) AS actual_available_beds
FROM public.beds b
JOIN public.rooms r
    ON r.id = b.room_id
JOIN public.blocks bl
    ON bl.id = r.block_id
WHERE b.status = 'available'
  AND r.status = 'active'
  AND bl.is_active = TRUE;


-- EXPECTED:
-- Both counts should be identical.


-- ============================================================
-- TEST 9: CHECK FOR ORPHANED BEDS
-- ============================================================

SELECT
    b.id,
    b.bed_code,
    b.room_id
FROM public.beds b
LEFT JOIN public.rooms r
    ON r.id = b.room_id
WHERE r.id IS NULL;


-- EXPECTED:
-- 0 rows


-- ============================================================
-- TEST 10: CHECK FOR ORPHANED ROOMS
-- ============================================================

SELECT
    r.id,
    r.room_code,
    r.block_id
FROM public.rooms r
LEFT JOIN public.blocks bl
    ON bl.id = r.block_id
WHERE bl.id IS NULL;


-- EXPECTED:
-- 0 rows


-- ============================================================
-- TEST 11: CHECK BED NUMBER UNIQUENESS WITHIN ROOM
-- ============================================================

SELECT
    room_id,
    bed_number,
    COUNT(*) AS duplicates
FROM public.beds
GROUP BY room_id, bed_number
HAVING COUNT(*) > 1;


-- EXPECTED:
-- 0 rows


-- ============================================================
-- TEST 12: CHECK ROOM CODE UNIQUENESS
-- ============================================================

SELECT
    room_code,
    COUNT(*) AS duplicates
FROM public.rooms
GROUP BY room_code
HAVING COUNT(*) > 1;


-- EXPECTED:
-- 0 rows


-- ============================================================
-- TEST 13: CHECK BED CODE UNIQUENESS
-- ============================================================

SELECT
    bed_code,
    COUNT(*) AS duplicates
FROM public.beds
GROUP BY bed_code
HAVING COUNT(*) > 1;


-- EXPECTED:
-- 0 rows


-- ============================================================
-- TEST 14: CHECK EXPECTED HALL STRUCTURE
-- ============================================================

SELECT
    COUNT(*) AS blocks
FROM public.blocks
WHERE code IN ('DOME', 'AHOE', 'HLIHA', 'BANKOE');


SELECT
    COUNT(*) AS rooms
FROM public.rooms r
JOIN public.blocks b
    ON b.id = r.block_id
WHERE b.code IN ('DOME', 'AHOE', 'HLIHA', 'BANKOE');


SELECT
    COUNT(*) AS beds
FROM public.beds bd
JOIN public.rooms r
    ON r.id = bd.room_id
JOIN public.blocks b
    ON b.id = r.block_id
WHERE b.code IN ('DOME', 'AHOE', 'HLIHA', 'BANKOE');


-- EXPECTED:
-- blocks = 4
-- rooms  = 160
-- beds   = 640


-- ============================================================
-- TEST 15: DOME MALE-ONLY ROOMS
-- ============================================================

SELECT
    r.room_code,
    r.gender_rule
FROM public.rooms r
JOIN public.blocks b
    ON b.id = r.block_id
WHERE b.code = 'DOME'
  AND r.room_number::INTEGER BETWEEN 31 AND 40
  AND r.gender_rule <> 'male_only';


-- EXPECTED:
-- 0 rows


-- ============================================================
-- TEST 16: HLIHA RESERVED ROOMS
-- ============================================================

SELECT
    r.room_code,
    r.status
FROM public.rooms r
JOIN public.blocks b
    ON b.id = r.block_id
WHERE b.code = 'HLIHA'
  AND r.room_number::INTEGER BETWEEN 1 AND 4
  AND r.status <> 'reserved';


-- EXPECTED:
-- 0 rows


-- ============================================================
-- TEST 17: HLIHA RESERVED BEDS
-- ============================================================

SELECT
    bd.bed_code,
    bd.status
FROM public.beds bd
JOIN public.rooms r
    ON r.id = bd.room_id
JOIN public.blocks b
    ON b.id = r.block_id
WHERE b.code = 'HLIHA'
  AND r.room_number::INTEGER BETWEEN 1 AND 4
  AND bd.status <> 'inactive';


-- EXPECTED:
-- 0 rows