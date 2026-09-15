BEGIN;

-- ============================================================
-- 025 ADMIN MANAGEMENT
-- Super Admin only
-- ============================================================

-- ------------------------------------------------------------
-- 1. LIST ADMINISTRATORS
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.superadmin_list_admins()
RETURNS TABLE (
    id UUID,
    email TEXT,
    full_name TEXT,
    role public.user_role,
    is_active BOOLEAN,
    created_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
    IF NOT public.is_super_admin() THEN
        RAISE EXCEPTION 'Super administrator access required';
    END IF;

    RETURN QUERY
    SELECT
        p.id,
        p.email,
        p.full_name,
        p.role,
        p.is_active,
        p.created_at,
        p.updated_at
    FROM public.profiles p
    WHERE p.role IN (
        'admin'::public.user_role,
        'super_admin'::public.user_role
    )
    ORDER BY
        CASE
            WHEN p.role = 'super_admin'::public.user_role THEN 0
            ELSE 1
        END,
        p.full_name NULLS LAST,
        p.email;
END;
$function$;


-- ------------------------------------------------------------
-- 2. CHANGE ADMIN STATUS / ROLE
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.superadmin_update_admin(
    p_admin_id UUID,
    p_role public.user_role DEFAULT NULL,
    p_is_active BOOLEAN DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_actor UUID;
    v_target_role public.user_role;
    v_target_active BOOLEAN;
    v_old_data JSONB;
    v_new_data JSONB;
    v_super_admin_count INTEGER;
BEGIN
    v_actor := auth.uid();

    IF v_actor IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    IF NOT public.is_super_admin() THEN
        RAISE EXCEPTION 'Super administrator access required';
    END IF;

    IF p_admin_id IS NULL THEN
        RAISE EXCEPTION 'Administrator ID is required';
    END IF;

    SELECT
        role,
        is_active
    INTO
        v_target_role,
        v_target_active
    FROM public.profiles
    WHERE id = p_admin_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Administrator account not found';
    END IF;

    -- Do not allow the current super admin to accidentally
    -- remove their own administrative protection.
    IF p_admin_id = v_actor
       AND (
           p_role IS DISTINCT FROM NULL
           OR p_is_active IS DISTINCT FROM NULL
       )
    THEN
        IF COALESCE(
            p_role,
            v_target_role
        ) <> 'super_admin'::public.user_role
        OR COALESCE(
            p_is_active,
            v_target_active
        ) IS NOT TRUE
        THEN
            RAISE EXCEPTION
                'You cannot remove or deactivate your own super administrator access';
        END IF;
    END IF;

    -- Never allow this RPC to create or preserve an unknown role.
    IF p_role IS NOT NULL
       AND p_role NOT IN (
           'admin'::public.user_role,
           'super_admin'::public.user_role
       )
    THEN
        RAISE EXCEPTION
            'Administrator role must be admin or super_admin';
    END IF;

    -- Protect the final active super administrator.
    IF v_target_role = 'super_admin'::public.user_role
       AND (
           COALESCE(p_role, v_target_role)
               <> 'super_admin'::public.user_role
           OR COALESCE(p_is_active, v_target_active) IS NOT TRUE
       )
    THEN
        SELECT COUNT(*)
        INTO v_super_admin_count
        FROM public.profiles
        WHERE role = 'super_admin'::public.user_role
          AND is_active = TRUE;

        IF v_super_admin_count <= 1 THEN
            RAISE EXCEPTION
                'The last active super administrator cannot be removed or deactivated';
        END IF;
    END IF;

    v_old_data := jsonb_build_object(
        'role', v_target_role,
        'is_active', v_target_active
    );

    UPDATE public.profiles
    SET
        role = COALESCE(p_role, role),
        is_active = COALESCE(p_is_active, is_active),
        updated_at = NOW()
    WHERE id = p_admin_id;

    SELECT jsonb_build_object(
        'role', role,
        'is_active', is_active
    )
    INTO v_new_data
    FROM public.profiles
    WHERE id = p_admin_id;

    PERFORM public.write_audit_log(
        'admin.updated',
        'profile',
        p_admin_id,
        v_old_data,
        v_new_data
    );

    RETURN TRUE;
END;
$function$;


-- ------------------------------------------------------------
-- 3. REVOKE ADMIN PRIVILEGES
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.superadmin_remove_admin(
    p_admin_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_actor UUID;
    v_target_role public.user_role;
    v_target_active BOOLEAN;
    v_old_data JSONB;
BEGIN
    v_actor := auth.uid();

    IF v_actor IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    IF NOT public.is_super_admin() THEN
        RAISE EXCEPTION 'Super administrator access required';
    END IF;

    IF p_admin_id IS NULL THEN
        RAISE EXCEPTION 'Administrator ID is required';
    END IF;

    IF p_admin_id = v_actor THEN
        RAISE EXCEPTION
            'You cannot remove your own super administrator access';
    END IF;

    SELECT
        role,
        is_active
    INTO
        v_target_role,
        v_target_active
    FROM public.profiles
    WHERE id = p_admin_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Administrator account not found';
    END IF;

    IF v_target_role NOT IN (
        'admin'::public.user_role,
        'super_admin'::public.user_role
    )
    THEN
        RAISE EXCEPTION 'The selected user is not an administrator';
    END IF;

    IF v_target_role = 'super_admin'::public.user_role THEN
        IF (
            SELECT COUNT(*)
            FROM public.profiles
            WHERE role = 'super_admin'::public.user_role
              AND is_active = TRUE
        ) <= 1 THEN
            RAISE EXCEPTION
                'The last active super administrator cannot be removed';
        END IF;
    END IF;

    v_old_data := jsonb_build_object(
        'role', v_target_role,
        'is_active', v_target_active
    );

    -- "Remove admin" means revoke application-level
    -- administrative privileges and disable the profile.
    UPDATE public.profiles
    SET
        role = 'student'::public.user_role,
        is_active = FALSE,
        updated_at = NOW()
    WHERE id = p_admin_id;

    PERFORM public.write_audit_log(
        'admin.removed',
        'profile',
        p_admin_id,
        v_old_data,
        jsonb_build_object(
            'role', 'student',
            'is_active', FALSE
        )
    );

    RETURN TRUE;
END;
$function$;


-- ------------------------------------------------------------
-- 4. PERMISSIONS
-- ------------------------------------------------------------

REVOKE ALL ON FUNCTION public.superadmin_list_admins()
FROM PUBLIC;

REVOKE ALL ON FUNCTION public.superadmin_update_admin(
    UUID,
    public.user_role,
    BOOLEAN
)
FROM PUBLIC;

REVOKE ALL ON FUNCTION public.superadmin_remove_admin(UUID)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.superadmin_list_admins()
TO authenticated;

GRANT EXECUTE ON FUNCTION public.superadmin_update_admin(
    UUID,
    public.user_role,
    BOOLEAN
)
TO authenticated;

GRANT EXECUTE ON FUNCTION public.superadmin_remove_admin(UUID)
TO authenticated;


COMMIT;