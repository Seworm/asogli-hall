BEGIN;

-- ============================================================
-- ASOGLI HALL ROOM ALLOCATION
-- 021_reservation_aware_available_beds.sql
--
-- Purpose:
--   Make available_beds() consistent with the authoritative
--   allocation eligibility rules.
--
-- A bed is returned only when:
--   - Block is active
--   - Room is active
--   - Bed is available
--   - Optional block filter matches
--   - Optional gender filter matches
--   - Bed is not currently reserved
--   - Room is not currently reserved
--
-- The allocation write operation remains authoritative:
--   allocate_student_bed()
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
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$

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
        -- ====================================================
        -- Active block
        -- ====================================================

        bl.is_active = TRUE

        -- ====================================================
        -- Active room
        -- ====================================================

        AND r.status = 'active'::public.room_status

        -- ====================================================
        -- Physically available bed
        -- ====================================================

        AND b.status = 'available'::public.bed_status

        -- ====================================================
        -- Optional block filter
        -- ====================================================

        AND (
            p_block_code IS NULL
            OR bl.code = UPPER(p_block_code)
        )

        -- ====================================================
        -- Optional gender compatibility
        -- ====================================================

        AND (
            p_gender IS NULL
            OR public.room_accepts_gender(
                r.id,
                p_gender
            )
        )

        -- ====================================================
        -- Reservation protection
        --
        -- Exclude beds with an active bed-level reservation.
        -- ====================================================

        AND NOT EXISTS (
            SELECT 1
            FROM public.reservations rb
            WHERE rb.bed_id = b.id
              AND (
                    rb.reserved_until IS NULL
                    OR rb.reserved_until > NOW()
                  )
        )

        -- ====================================================
        -- Room-level reservation protection
        --
        -- A room reservation protects every bed in that room.
        -- ====================================================

        AND NOT EXISTS (
            SELECT 1
            FROM public.reservations rr
            WHERE rr.room_id = r.id
              AND (
                    rr.reserved_until IS NULL
                    OR rr.reserved_until > NOW()
                  )
        )

    ORDER BY
        bl.code,
        r.room_number,
        b.bed_number;

$function$;


REVOKE ALL
ON FUNCTION public.available_beds(
    TEXT,
    public.gender_type
)
FROM PUBLIC;

GRANT EXECUTE
ON FUNCTION public.available_beds(
    TEXT,
    public.gender_type
)
TO authenticated;


COMMIT;