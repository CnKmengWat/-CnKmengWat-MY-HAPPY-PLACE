ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS profile_id text;

UPDATE public.profiles AS p
SET profile_id = u.raw_user_meta_data->>'profile_id'
FROM auth.users AS u
WHERE u.id = p.id
  AND COALESCE(u.raw_user_meta_data->>'profile_id', '') ~ '^[0-9]{8}$'
  AND p.profile_id IS DISTINCT FROM u.raw_user_meta_data->>'profile_id';

WITH ranked AS (
  SELECT id, profile_id,
         row_number() OVER (PARTITION BY profile_id ORDER BY id) AS rn
  FROM public.profiles
  WHERE profile_id IS NOT NULL
)
UPDATE public.profiles AS p
SET profile_id = NULL
FROM ranked AS r
WHERE p.id = r.id AND r.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_profile_id_unique
ON public.profiles (profile_id)
WHERE profile_id IS NOT NULL;
