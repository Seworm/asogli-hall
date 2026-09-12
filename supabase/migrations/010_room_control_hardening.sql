BEGIN;

-- ============================================================
-- 010 ROOM CONTROL HARDENING
-- ============================================================
-- Rules:
-- 1. Admins cannot manually create an occupied bed.
-- 2. Occupancy is controlled only by allocation RPCs.
-- 3. A bed can only become available when its room is active.
-- 4. A bed in a non-active room cannot be made available.
-- ============================================================


-- ------------------------------------------------------------
-- HARDEN BED STATUS CONTROL
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_set_bed_status(
    p_bed_id UUID,
    p_status public.bed_status
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_bed RECORD;
    v_room RECORD;
    v_old_status public.bed_status;
BEGIN

    -- Authentication required
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    -- Admin only
    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Administrator access required';
    END IF;

    -- Prevent manual occupancy.
    -- Occupied status must come from allocate_bed().
    IF p_status = 'occupied' THEN
        RAISE EXCEPTION
            'Beds cannot be manually marked occupied. Use the allocation process.';
    END IF;

    -- Lock the bed
    SELECT
        id,
        room_id,
        status
    INTO v_bed
    FROM public.beds
    WHERE id = p_bed_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Bed not found';
    END IF;

    v_old_status := v_bed.status;

    -- No change
    IF v_old_status = p_status THEN
        RETURN TRUE;
    END IF;

    -- Load parent room
    SELECT
        id,
        room_code,
        status
    INTO v_room
    FROM public.rooms
    WHERE id = v_bed.room_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Parent room not found';
    END IF;

    -- Occupied beds cannot be manually changed.
    IF v_old_status = 'occupied' THEN
        RAISE EXCEPTION
            'Occupied beds must be released through the allocation process.';
    END IF;

    -- A bed can only become available inside an active room.
    IF p_status = 'available'
       AND v_room.status <> 'active' THEN
        RAISE EXCEPTION
            'Bed cannot be made available while room % is %.',
            v_room.room_code,
            v_room.status;
    END IF;

    -- Update
    UPDATE public.beds
    SET
        status = p_status,
        updated_at = NOW()
    WHERE id = p_bed_id;

    -- Audit
    PERFORM public.write_audit_log(
        'ADMIN_SET_BED_STATUS',
        'bed',
        p_bed_id,
        jsonb_build_object(
            'status', v_old_status
        ),
        jsonb_build_object(
            'status', p_status,
            'room_code', v_room.room_code
        )
    );

    RETURN TRUE;

END;
$function$;


-- ------------------------------------------------------------
-- HARDEN ROOM STATUS CONTROL
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_set_room_status(
    p_room_id UUID,
    p_status public.room_status
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_room RECORD;
    v_old_status public.room_status;
    v_occupied INTEGER;
BEGIN

    -- Authentication required
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    -- Admin only
    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Administrator access required';
    END IF;

    -- Lock room
    SELECT
        id,
        room_code,
        status
    INTO v_room
    FROM public.rooms
    WHERE id = p_room_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Room not found';
    END IF;

    v_old_status := v_room.status;

    -- No change
    IF v_old_status = p_status THEN
        RETURN TRUE;
    END IF;

    -- Count occupied beds
    SELECT COUNT(*)
    INTO v_occupied
    FROM public.beds
    WHERE room_id = p_room_id
      AND status = 'occupied';

    -- Never disable a room containing occupants.
    IF p_status IN ('reserved', 'maintenance', 'inactive')
       AND v_occupied > 0 THEN

        RAISE EXCEPTION
            'Room % has % occupied bed(s). Transfer/cancel occupants before changing room status.',
            v_room.room_code,
            v_occupied;
    END IF;

    -- Update room
    UPDATE public.rooms
    SET
        status = p_status,
        updated_at = NOW()
    WHERE id = p_room_id;

    -- If room becomes unavailable, make all non-occupied beds unavailable.
    IF p_status IN ('reserved', 'maintenance', 'inactive') THEN

        UPDATE public.beds
        SET
            status = CASE
                WHEN status = 'occupied' THEN 'occupied'::public.bed_status
                ELSE 'inactive'::public.bed_status
            END,
            updated_at = NOW()
        WHERE room_id = p_room_id;

    END IF;

    -- When a room becomes active, do NOT automatically restore beds.
    -- Admin must deliberately restore beds to available.
    PERFORM public.write_audit_log(
        'ADMIN_SET_ROOM_STATUS',
        'room',
        p_room_id,
        jsonb_build_object(
            'status', v_old_status
        ),
        jsonb_build_object(
            'status', p_status,
            'room_code', v_room.room_code,
            'occupied_beds', v_occupied
        )
    );

    RETURN TRUE;

END;
$function$;


GRANT EXECUTE ON FUNCTION public.admin_set_bed_status(UUID, public.bed_status)
TO authenticated;

GRANT EXECUTE ON FUNCTION public.admin_set_room_status(UUID, public.room_status)
TO authenticated;


COMMIT;