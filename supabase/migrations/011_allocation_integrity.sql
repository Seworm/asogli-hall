BEGIN;

-- ============================================================
-- 011 ALLOCATION INTEGRITY
-- ============================================================
-- Database-level protection for bed occupancy.
-- The UI must never be trusted as the security boundary.
-- ============================================================

CREATE OR REPLACE FUNCTION public.enforce_bed_room_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_room_status public.room_status;
    v_room_code TEXT;
BEGIN

    SELECT
        status,
        room_code
    INTO
        v_room_status,
        v_room_code
    FROM public.rooms
    WHERE id = NEW.room_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Parent room does not exist';
    END IF;

    -- Occupancy is only valid in an active room.
    IF NEW.status = 'occupied'
       AND v_room_status <> 'active' THEN

        RAISE EXCEPTION
            'Bed cannot be occupied because room % is %.',
            v_room_code,
            v_room_status;
    END IF;

    -- Available beds must belong to active rooms.
    IF NEW.status = 'available'
       AND v_room_status <> 'active' THEN

        RAISE EXCEPTION
            'Bed cannot be available because room % is %.',
            v_room_code,
            v_room_status;
    END IF;

    RETURN NEW;
END;
$function$;


DROP TRIGGER IF EXISTS trg_enforce_bed_room_status
ON public.beds;

CREATE TRIGGER trg_enforce_bed_room_status
BEFORE INSERT OR UPDATE OF status, room_id
ON public.beds
FOR EACH ROW
EXECUTE FUNCTION public.enforce_bed_room_status();


-- ============================================================
-- Prevent an occupied bed from being moved to another room.
-- This is primarily defensive because room_id should normally
-- never change after seeding.
-- ============================================================

CREATE OR REPLACE FUNCTION public.prevent_occupied_bed_move()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $function$
BEGIN

    IF OLD.status = 'occupied'
       AND NEW.room_id <> OLD.room_id THEN

        RAISE EXCEPTION
            'Occupied beds cannot be moved between rooms.';
    END IF;

    RETURN NEW;
END;
$function$;


DROP TRIGGER IF EXISTS trg_prevent_occupied_bed_move
ON public.beds;

CREATE TRIGGER trg_prevent_occupied_bed_move
BEFORE UPDATE OF room_id
ON public.beds
FOR EACH ROW
EXECUTE FUNCTION public.prevent_occupied_bed_move();


COMMIT;