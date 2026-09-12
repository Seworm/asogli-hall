BEGIN;

ALTER TABLE public.blocks
ADD COLUMN IF NOT EXISTS description TEXT;

INSERT INTO public.blocks (
    code,
    name,
    description,
    is_active
)
VALUES
(
    'DOME',
    'Dome',
    'Dome Block',
    TRUE
),
(
    'AHOE',
    'Ahoe',
    'Ahoe Block',
    TRUE
),
(
    'HLIHA',
    'Hliha',
    'Hliha Block',
    TRUE
),
(
    'BANKOE',
    'Bankoe',
    'Bankoe Block',
    TRUE
)
ON CONFLICT (code)
DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    is_active = EXCLUDED.is_active;

COMMIT;