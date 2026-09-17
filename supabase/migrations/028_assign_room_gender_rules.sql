BEGIN;

-- ============================================================
-- 028 ASSIGN ROOM GENDER RULES
-- ============================================================
-- Male / Female room assignments for Asogli Hall.
--
-- Any room not explicitly listed below remains:
--     any = no gender restriction
--
-- Final corrections:
--     AHOE-33   = female_only
--     BANKOE-30 = female_only
--     BANKOE-39 = male_only
--
-- Existing active occupants are checked before changes are made.
-- ============================================================


-- ============================================================
-- 1. RESET ALL ROOMS TO NO GENDER RESTRICTION
-- ============================================================

UPDATE public.rooms
SET
    gender_rule = 'any'::public.room_gender_rule,
    updated_at = NOW();


-- ============================================================
-- 2. MALE ROOMS
-- ============================================================

WITH male_rooms AS (

    -- AHOE
    SELECT 'AHOE'::text AS block_code, room_number
    FROM generate_series(31, 40) AS room_number

    UNION ALL
    SELECT 'AHOE', room_number
    FROM (
        VALUES
            (23),
            (29),
            (30),
            (10),
            (18),
            (9),
            (2),
            (5),
            (7),
            (8)
    ) AS x(room_number)

    -- BANKOE
    UNION ALL
    SELECT 'BANKOE', room_number
    FROM generate_series(1, 10) AS room_number

    UNION ALL
    SELECT 'BANKOE', room_number
    FROM generate_series(31, 40) AS room_number

    UNION ALL
    SELECT 'BANKOE', room_number
    FROM (
        VALUES
            (19),
            (27),
            (28)
    ) AS x(room_number)

    -- HLIHA
    UNION ALL
    SELECT 'HLIHA', room_number
    FROM (
        VALUES
            (2),
            (3),
            (8),
            (10),
            (12),
            (13),
            (15),
            (16),
            (18),
            (20),
            (22),
            (24),
            (25),
            (26),
            (30),
            (40)
    ) AS x(room_number)

    UNION ALL
    SELECT 'HLIHA', room_number
    FROM generate_series(31, 35) AS room_number

    -- DOME
    UNION ALL
    SELECT 'DOME', room_number
    FROM generate_series(1, 4) AS room_number

    UNION ALL
    SELECT 'DOME', room_number
    FROM generate_series(6, 10) AS room_number

    UNION ALL
    SELECT 'DOME', room_number
    FROM (
        VALUES
            (23),
            (24),
            (27),
            (29),
            (30)
    ) AS x(room_number)

    UNION ALL
    SELECT 'DOME', room_number
    FROM generate_series(31, 40) AS room_number
)

UPDATE public.rooms r
SET
    gender_rule = 'male_only'::public.room_gender_rule,
    updated_at = NOW()
FROM public.blocks b
JOIN male_rooms m
    ON m.block_code = b.code
WHERE r.block_id = b.id
  AND r.room_number::integer = m.room_number;


-- ============================================================
-- 3. FEMALE ROOMS
-- ============================================================

WITH female_rooms AS (

    -- AHOE
    SELECT 'AHOE'::text AS block_code, room_number
    FROM (
        VALUES
            (1),
            (3),
            (4),
            (6),
            (22),
            (24),
            (25),
            (26),
            (27),
            (28),
            (33)
    ) AS x(room_number)

    UNION ALL
    SELECT 'AHOE', room_number
    FROM generate_series(11, 20) AS room_number

    -- BANKOE
    UNION ALL
    SELECT 'BANKOE', room_number
    FROM generate_series(11, 17) AS room_number

    UNION ALL
    SELECT 'BANKOE', room_number
    FROM generate_series(21, 26) AS room_number

    UNION ALL
    SELECT 'BANKOE', room_number
    FROM (
        VALUES
            (29),
            (30)
    ) AS x(room_number)

    -- DOME
    UNION ALL
    SELECT 'DOME', room_number
    FROM (
        VALUES
            (5),
            (22),
            (25)
    ) AS x(room_number)

    UNION ALL
    SELECT 'DOME', room_number
    FROM generate_series(11, 15) AS room_number

    UNION ALL
    SELECT 'DOME', room_number
    FROM generate_series(17, 20) AS room_number

    -- HLIHA
    UNION ALL
    SELECT 'HLIHA', room_number
    FROM (
        VALUES
            (1),
            (9),
            (11),
            (14),
            (19),
            (21),
            (27),
            (28),
            (29)
    ) AS x(room_number)

    UNION ALL
    SELECT 'HLIHA', room_number
    FROM generate_series(4, 7) AS room_number

    UNION ALL
    SELECT 'HLIHA', room_number
    FROM generate_series(36, 39) AS room_number
)

UPDATE public.rooms r
SET
    gender_rule = 'female_only'::public.room_gender_rule,
    updated_at = NOW()
FROM public.blocks b
JOIN female_rooms f
    ON f.block_code = b.code
WHERE r.block_id = b.id
  AND r.room_number::integer = f.room_number;


-- ============================================================
-- 4. VERIFY EVERY ROOM HAS A VALID RULE
-- ============================================================

DO $$
DECLARE
    v_room_count INTEGER;
    v_invalid_count INTEGER;
BEGIN

    SELECT COUNT(*)
    INTO v_room_count
    FROM public.rooms;

    IF v_room_count <> 160 THEN
        RAISE EXCEPTION
            'Expected 160 rooms, found %',
            v_room_count;
    END IF;

    SELECT COUNT(*)
    INTO v_invalid_count
    FROM public.rooms
    WHERE gender_rule IS NULL;

    IF v_invalid_count > 0 THEN
        RAISE EXCEPTION
            '% rooms have NULL gender rules',
            v_invalid_count;
    END IF;

END;
$$;


-- ============================================================
-- 5. PROTECT EXISTING ACTIVE ALLOCATIONS
-- ============================================================
-- A room cannot be changed to a gender-specific rule if it
-- currently contains an incompatible active occupant.
--
-- This check happens AFTER assignment statements above but
-- BEFORE COMMIT, so any conflict rolls back the entire
-- transaction.


DO $$
DECLARE
    v_conflict RECORD;
BEGIN

    SELECT
        b.code AS block_code,
        r.room_code,
        r.gender_rule,
        s.student_id,
        s.gender
    INTO v_conflict
    FROM public.allocations a
    JOIN public.students s
        ON s.id = a.student_id
    JOIN public.beds bed
        ON bed.id = a.bed_id
    JOIN public.rooms r
        ON r.id = bed.room_id
    JOIN public.blocks b
        ON b.id = r.block_id
    WHERE a.status = 'active'::public.allocation_status
      AND (
            (
                r.gender_rule = 'male_only'::public.room_gender_rule
                AND s.gender IS DISTINCT FROM
                    'male'::public.gender_type
            )
            OR
            (
                r.gender_rule = 'female_only'::public.room_gender_rule
                AND s.gender IS DISTINCT FROM
                    'female'::public.gender_type
            )
      )
    LIMIT 1;

    IF FOUND THEN
        RAISE EXCEPTION
            'Gender assignment conflicts with active occupant: room %, student %, gender %, rule %',
            v_conflict.room_code,
            v_conflict.student_id,
            COALESCE(v_conflict.gender::text, 'NULL'),
            v_conflict.gender_rule;
    END IF;

END;
$$;


-- ============================================================
-- 6. AUDIT LOG
-- ============================================================

DO $$
BEGIN

    PERFORM public.write_audit_log(
        'ADMIN_ASSIGN_ROOM_GENDER_RULES',
        'rooms',
        NULL,
        jsonb_build_object(
            'description',
            'Assigned Asogli Hall room gender rules',
            'male_room_rule',
            'male_only',
            'female_room_rule',
            'female_only',
            'remaining_room_rule',
            'any'
        ),
        jsonb_build_object(
            'source',
            '028_assign_room_gender_rules'
        )
    );

END;
$$;


COMMIT;