-- Anonymous Supabase users do not have an email address.
ALTER TABLE public.perfiles
  ALTER COLUMN email DROP NOT NULL;
