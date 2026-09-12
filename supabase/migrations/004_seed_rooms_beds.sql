BEGIN;

-- ============================================================
-- SEED ROOMS AND BEDS
--
-- 4 blocks
-- 40 rooms per block
-- 4 beds per room
-- 160 rooms
-- 640 physical beds
--
-- Special rules:
--   DOME rooms 31-40 = male only
--   HLIHA rooms 1-4 = reserved
-- ============================================================

DO $$
DECLARE
  v_block RECORD;
  v_room_id UUID;
  v_room_number INTEGER;
  v_bed_number INTEGER;
  v_gender_rule public.room_gender_rule;
  v_room_status public.room_status;
  v_bed_status public.bed_status;
BEGIN

  FOR v_block IN
    SELECT id, code
    FROM public.blocks
    WHERE code IN ('DOME', 'AHOE', 'HLIHA', 'BANKOE')
    ORDER BY code
  LOOP

    FOR v_room_number IN 1..40 LOOP

      -- Default room configuration
      v_gender_rule := 'any';
      v_room_status := 'active';
      v_bed_status := 'available';

      -- Dome rooms 31-40 are male only
      IF v_block.code = 'DOME'
         AND v_room_number BETWEEN 31 AND 40
      THEN
        v_gender_rule := 'male_only';
      END IF;

      -- Hliha rooms 1-4 are reserved
      IF v_block.code = 'HLIHA'
         AND v_room_number BETWEEN 1 AND 4
      THEN
        v_room_status := 'reserved';
        v_bed_status := 'inactive';
      END IF;

      -- --------------------------------------------------------
      -- Create/update room
      -- --------------------------------------------------------

          INSERT INTO public.rooms (
        block_id,
        floor,
        room_number,
        room_code,
        capacity,
        gender_rule,
        status
    )
    VALUES (
        v_block.id,
        CASE
            WHEN v_room_number BETWEEN 1 AND 10 THEN '1'
            WHEN v_room_number BETWEEN 11 AND 20 THEN '2'
            WHEN v_room_number BETWEEN 21 AND 30 THEN '3'
            WHEN v_room_number BETWEEN 31 AND 40 THEN '4'
        END,
        v_room_number,
        v_block.code || '-' || LPAD(v_room_number::TEXT, 2, '0'),
        4,
        v_gender_rule,
        v_room_status
    )
    ON CONFLICT (block_id, room_number)
    DO UPDATE SET
        floor = EXCLUDED.floor,
        room_code = EXCLUDED.room_code,
        capacity = EXCLUDED.capacity,
        gender_rule = EXCLUDED.gender_rule,
        status = EXCLUDED.status
    RETURNING id INTO v_room_id;
      
      -- --------------------------------------------------------
      -- Create exactly four beds per room
      -- --------------------------------------------------------

      FOR v_bed_number IN 1..4 LOOP

       INSERT INTO public.beds (
    room_id,
    bed_number,
    bed_code,
    status
)
VALUES (
    v_room_id,
    v_bed_number,
    v_block.code
        || '-' ||
        LPAD(v_room_number::TEXT, 2, '0')
        || '-' ||
        v_bed_number::TEXT,
    v_bed_status
)
ON CONFLICT (room_id, bed_number)
DO UPDATE SET
    bed_code = EXCLUDED.bed_code,
    status = EXCLUDED.status;

      END LOOP;

    END LOOP;

  END LOOP;

END $$;


-- ============================================================
-- VALIDATION
-- ============================================================

DO $$
DECLARE
  v_block_count INTEGER;
  v_room_count INTEGER;
  v_bed_count INTEGER;
  v_reserved_room_count INTEGER;
  v_male_only_room_count INTEGER;
BEGIN

  SELECT COUNT(*)
  INTO v_block_count
  FROM public.blocks
  WHERE code IN ('DOME', 'AHOE', 'HLIHA', 'BANKOE');

  SELECT COUNT(*)
  INTO v_room_count
  FROM public.rooms;

  SELECT COUNT(*)
  INTO v_bed_count
  FROM public.beds;

  SELECT COUNT(*)
  INTO v_reserved_room_count
  FROM public.rooms
  WHERE status = 'reserved';

  SELECT COUNT(*)
  INTO v_male_only_room_count
  FROM public.rooms
  WHERE gender_rule = 'male_only';

  IF v_block_count <> 4 THEN
    RAISE EXCEPTION
      'Seed validation failed: expected 4 blocks, found %',
      v_block_count;
  END IF;

  IF v_room_count <> 160 THEN
    RAISE EXCEPTION
      'Seed validation failed: expected 160 rooms, found %',
      v_room_count;
  END IF;

  IF v_bed_count <> 640 THEN
    RAISE EXCEPTION
      'Seed validation failed: expected 640 beds, found %',
      v_bed_count;
  END IF;

  IF v_reserved_room_count <> 4 THEN
    RAISE EXCEPTION
      'Seed validation failed: expected 4 reserved rooms, found %',
      v_reserved_room_count;
  END IF;

  IF v_male_only_room_count <> 10 THEN
    RAISE EXCEPTION
      'Seed validation failed: expected 10 male-only rooms, found %',
      v_male_only_room_count;
  END IF;

END $$;

COMMIT;