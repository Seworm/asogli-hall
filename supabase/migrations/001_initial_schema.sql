BEGIN;

-- ============================================================
-- ASOGLI HALL ROOM ALLOCATION
-- 001_initial_schema.sql
-- Core database schema
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================
-- ENUMS
-- ============================================================

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type WHERE typname = 'user_role'
    ) THEN
        CREATE TYPE public.user_role AS ENUM (
            'student',
            'admin',
            'super_admin'
        );
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_type WHERE typname = 'gender_type'
    ) THEN
        CREATE TYPE public.gender_type AS ENUM (
            'male',
            'female'
        );
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_type WHERE typname = 'room_status'
    ) THEN
        CREATE TYPE public.room_status AS ENUM (
            'active',
            'reserved',
            'maintenance',
            'inactive'
        );
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_type WHERE typname = 'bed_status'
    ) THEN
        CREATE TYPE public.bed_status AS ENUM (
            'available',
            'occupied',
            'maintenance',
            'inactive'
        );
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_type WHERE typname = 'allocation_status'
    ) THEN
        CREATE TYPE public.allocation_status AS ENUM (
            'active',
            'cancelled',
            'transferred'
        );
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_type WHERE typname = 'room_gender_rule'
    ) THEN
        CREATE TYPE public.room_gender_rule AS ENUM (
            'any',
            'male_only',
            'female_only'
        );
    END IF;
END
$$;

-- ============================================================
-- PROFILES
-- Linked to Supabase auth.users
-- ============================================================

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS full_name TEXT;

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Normalize role if the existing column is text.
DO $$
DECLARE
    role_type TEXT;
BEGIN
    SELECT format_type(a.atttypid, a.atttypmod)
    INTO role_type
    FROM pg_attribute a
    WHERE a.attrelid = 'public.profiles'::regclass
      AND a.attname = 'role'
      AND NOT a.attisdropped;

    IF role_type IS NULL THEN
        ALTER TABLE public.profiles
            ADD COLUMN role public.user_role NOT NULL DEFAULT 'student';
    ELSIF role_type <> 'public.user_role' THEN
        ALTER TABLE public.profiles
            ALTER COLUMN role DROP DEFAULT;

        ALTER TABLE public.profiles
            ALTER COLUMN role TYPE public.user_role
            USING (
                CASE
                    WHEN role IS NULL THEN 'student'::public.user_role
                    WHEN lower(role::text) IN ('student', 'admin', 'super_admin')
                        THEN lower(role::text)::public.user_role
                    ELSE 'student'::public.user_role
                END
            );

        ALTER TABLE public.profiles
            ALTER COLUMN role SET DEFAULT 'student'::public.user_role;
    END IF;
END
$$;

ALTER TABLE public.profiles
    ALTER COLUMN role SET DEFAULT 'student';

ALTER TABLE public.profiles
    ALTER COLUMN role SET NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'profiles_auth_user_fk'
    ) THEN
        ALTER TABLE public.profiles
            ADD CONSTRAINT profiles_auth_user_fk
            FOREIGN KEY (id)
            REFERENCES auth.users(id)
            ON DELETE CASCADE;
    END IF;
END
$$;

-- ============================================================
-- STUDENTS
--
-- IMPORTANT:
-- This schema matches the authoritative
-- 202609010002_student_seed.sql file.
--
-- Public UHAS identifier:
--   student_id
--
-- Internal database identifier:
--   id UUID
-- ============================================================

CREATE TABLE IF NOT EXISTS public.students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID UNIQUE
        REFERENCES public.profiles(id)
        ON DELETE SET NULL,

    student_id TEXT NOT NULL UNIQUE,

    student_name TEXT NOT NULL,

    level INTEGER NOT NULL
        CHECK (level IN (100, 200, 300, 400, 500, 600)),

    programme TEXT NOT NULL,

    gender public.gender_type,

    eligible BOOLEAN NOT NULL DEFAULT TRUE,

    access_code TEXT NOT NULL UNIQUE,

    access_code_used BOOLEAN NOT NULL DEFAULT FALSE,

    activated_at TIMESTAMPTZ,

    phone TEXT,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT students_activation_state_check
    CHECK (
        (
            access_code_used = FALSE
            AND activated_at IS NULL
            AND user_id IS NULL
        )
        OR
        (
            access_code_used = TRUE
            AND activated_at IS NOT NULL
            AND user_id IS NOT NULL
        )
    )
);

-- ============================================================
-- BLOCKS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.blocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    code TEXT NOT NULL UNIQUE,

    name TEXT NOT NULL UNIQUE,

    description TEXT,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- ============================================================
-- ROOMS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    block_id UUID NOT NULL
        REFERENCES public.blocks(id)
        ON DELETE RESTRICT,

    floor TEXT NOT NULL,

    room_number TEXT NOT NULL,

    room_code TEXT NOT NULL UNIQUE,

    capacity INTEGER NOT NULL DEFAULT 4
        CHECK (capacity > 0),

    gender_rule public.room_gender_rule
        NOT NULL DEFAULT 'any',

    status public.room_status
        NOT NULL DEFAULT 'active',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE(block_id, room_number)
);

-- ============================================================
-- BEDS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.beds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    room_id UUID NOT NULL
        REFERENCES public.rooms(id)
        ON DELETE RESTRICT,

    bed_number INTEGER NOT NULL
        CHECK (bed_number > 0),

    bed_code TEXT NOT NULL UNIQUE,

    status public.bed_status
        NOT NULL DEFAULT 'available',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE(room_id, bed_number)
);

-- ============================================================
-- RESERVATIONS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.reservations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    student_id UUID NOT NULL
        REFERENCES public.students(id)
        ON DELETE CASCADE,

    room_id UUID
        REFERENCES public.rooms(id)
        ON DELETE CASCADE,

    bed_id UUID
        REFERENCES public.beds(id)
        ON DELETE CASCADE,

    reserved_by UUID
        REFERENCES public.profiles(id)
        ON DELETE SET NULL,

    reserved_until TIMESTAMPTZ,

    notes TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT reservation_target_check
    CHECK (
        room_id IS NOT NULL
        OR bed_id IS NOT NULL
    )
);

-- ============================================================
-- ALLOCATIONS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    student_id UUID NOT NULL
        REFERENCES public.students(id)
        ON DELETE RESTRICT,

    bed_id UUID NOT NULL
        REFERENCES public.beds(id)
        ON DELETE RESTRICT,

    status public.allocation_status
        NOT NULL DEFAULT 'active',

    allocated_by UUID
        REFERENCES public.profiles(id)
        ON DELETE SET NULL,

    allocated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    cancelled_at TIMESTAMPTZ,

    cancellation_reason TEXT,

    notes TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- One active bed allocation per student.
CREATE UNIQUE INDEX IF NOT EXISTS allocations_one_active_student
ON public.allocations(student_id)
WHERE status = 'active';

-- One active student allocation per bed.
CREATE UNIQUE INDEX IF NOT EXISTS allocations_one_active_bed
ON public.allocations(bed_id)
WHERE status = 'active';

-- ============================================================
-- AUDIT LOGS
-- ============================================================

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    actor_id UUID
        REFERENCES public.profiles(id)
        ON DELETE SET NULL,

    action TEXT NOT NULL,

    entity_type TEXT,

    entity_id UUID,

    metadata JSONB NOT NULL DEFAULT '{}'::JSONB,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- ============================================================

CREATE INDEX IF NOT EXISTS students_level_idx
ON public.students(level);

CREATE INDEX IF NOT EXISTS students_programme_idx
ON public.students(programme);

CREATE INDEX IF NOT EXISTS students_gender_idx
ON public.students(gender);

CREATE INDEX IF NOT EXISTS students_eligible_idx
ON public.students(eligible);

CREATE INDEX IF NOT EXISTS students_active_idx
ON public.students(is_active);

CREATE INDEX IF NOT EXISTS rooms_block_idx
ON public.rooms(block_id);

CREATE INDEX IF NOT EXISTS rooms_status_idx
ON public.rooms(status);

CREATE INDEX IF NOT EXISTS beds_room_idx
ON public.beds(room_id);

CREATE INDEX IF NOT EXISTS beds_status_idx
ON public.beds(status);

CREATE INDEX IF NOT EXISTS allocations_status_idx
ON public.allocations(status);

CREATE INDEX IF NOT EXISTS allocations_student_idx
ON public.allocations(student_id);

CREATE INDEX IF NOT EXISTS allocations_bed_idx
ON public.allocations(bed_id);

CREATE INDEX IF NOT EXISTS audit_logs_actor_idx
ON public.audit_logs(actor_id);

CREATE INDEX IF NOT EXISTS audit_logs_entity_idx
ON public.audit_logs(entity_type, entity_id);

-- ============================================================
-- NORMALIZATION INDEXES
-- ============================================================

CREATE UNIQUE INDEX IF NOT EXISTS students_student_id_upper_idx
ON public.students (UPPER(BTRIM(student_id)));

CREATE UNIQUE INDEX IF NOT EXISTS students_access_code_upper_idx
ON public.students (UPPER(BTRIM(access_code)));

COMMIT;