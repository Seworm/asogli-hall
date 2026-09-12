BEGIN;

-- ============================================================
-- ASOGLI HALL
-- 009_admin_room_controls.sql
--
-- Controlled administrative mutation functions for rooms/beds.
-- All mutations:
--   1. Require authentication.
--   2. Require admin privileges.
--   3. Protect occupied beds.
--   4. Protect occupied rooms.
--   5. Write audit records.
-- ============================================================


-- ============================================================
-- SET ROOM STATUS
-- ============================================================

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
    v_room public.rooms%ROWTYPE;
    v_occupied_count INTEGER;
    v_old_status public.room_status;
BEGIN

    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Administrator access required';
    END IF;

    SELECT *
    INTO v_room
    FROM public.rooms
    WHERE id = p_room_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Room not found';
    END IF;

    v_old_status := v_room.status;

    IF v_old_status = p_status THEN
        RETURN TRUE;
    END IF;

    SELECT COUNT(*)
    INTO v_occupied_count
    FROM public.beds
    WHERE room_id = p_room_id
      AND status = 'occupied'::public.bed_status;

    -- Never allow an occupied room to become unavailable.
    IF p_status IN (
        'reserved'::public.room_status,
        'maintenance'::public.room_status,
        'inactive'::public.room_status
    )
    AND v_occupied_count > 0 THEN
        RAISE EXCEPTION
            'Room has % occupied bed(s); cancel or transfer allocations before changing room to unavailable',
            v_occupied_count;
    END IF;

    UPDATE public.rooms
    SET
        status = p_status,
        updated_at = NOW()
    WHERE id = p_room_id;

    PERFORM public.write_audit_log(
        'ADMIN_SET_ROOM_STATUS',
        'room',
        p_room_id,
        jsonb_build_object(
            'room_id', p_room_id,
            'status', v_old_status
        ),
        jsonb_build_object(
            'room_id', p_room_id,
            'status', p_status
        )
    );

    RETURN TRUE;
END;

$function$;


-- ============================================================
-- SET BED STATUS
-- ============================================================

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
    v_bed public.beds%ROWTYPE;
    v_old_status public.bed_status;
    v_room public.rooms%ROWTYPE;
BEGIN

    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    IF NOT public.is_admin() THEN
        RAISE EXCEPTION 'Administrator access required';
    END IF;

    SELECT *
    INTO v_bed
    FROM public.beds
    WHERE id = p_bed_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Bed not found';
    END IF;

    v_old_status := v_bed.status;

    IF v_old_status = p_status THEN
        RETURN TRUE;
    END IF;

    SELECT *
    INTO v_room
    FROM public.rooms
    WHERE id = v_bed.room_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Parent room not found';
    END IF;

    -- Occupied beds must be handled through the allocation engine.
    IF v_old_status = 'occupied'::public.bed_status
       AND p_status <> 'occupied'::public.bed_status THEN

        RAISE EXCEPTION
            'Occupied bed cannot be manually changed; cancel or transfer its allocation first';
    END IF;

    -- A bed cannot become available if its room is unavailable.
    IF p_status = 'available'::public.bed_status
       AND v_room.status <> 'active'::public.room_status THEN

        RAISE EXCEPTION
            'Bed cannot become available while its room is %',
            v_room.status;
    END IF;

    -- Beds in reserved/maintenance/inactive rooms cannot be activated.
    IF p_status = 'available'::public.bed_status
       AND v_room.status IN (
            'reserved'::public.room_status,
            'maintenance'::public.room_status,
            'inactive'::public.room_status
       ) THEN

        RAISE EXCEPTION
            'Bed cannot be made available while its room is unavailable';
    END IF;

    UPDATE public.beds
    SET
        status = p_status,
        updated_at = NOW()
    WHERE id = p_bed_id;

    PERFORM public.write_audit_log(
        'ADMIN_SET_BED_STATUS',
        'bed',
        p_bed_id,
        jsonb_build_object(
            'bed_id', p_bed_id,
            'room_id', v_bed.room_id,
            'status', v_old_status
        ),
        jsonb_build_object(
            'bed_id', p_bed_id,
            'room_id', v_bed.room_id,
            'status', p_status
        )
    );

    RETURN TRUE;
END;

$function$;


-- ============================================================
-- GRANTS
-- ============================================================

GRANT EXECUTE ON FUNCTION public.admin_set_room_status(
    UUID,
    public.room_status
)
TO authenticated;

GRANT EXECUTE ON FUNCTION public.admin_set_bed_status(
    UUID,
    public.bed_status
)
TO authenticated;


COMMIT;