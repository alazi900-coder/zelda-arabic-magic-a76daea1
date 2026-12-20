-- Run with a privileged SQL session. All fixture changes roll back inside
-- the exception block; no auth.users rows are created, changed or deleted.
DO $$
DECLARE
  owner_id uuid;
BEGIN
  SELECT id INTO STRICT owner_id FROM public.profiles LIMIT 1;
  BEGIN
    INSERT INTO public.translation_projects(user_id, name)
      VALUES (owner_id, '__account_deletion_regression__');
    INSERT INTO public.glossaries(user_id, name, content)
      VALUES (owner_id, '__account_deletion_regression__', 'test');
    DELETE FROM public.profiles WHERE id = owner_id;
    IF EXISTS (SELECT 1 FROM public.translation_projects WHERE user_id = owner_id)
      OR EXISTS (SELECT 1 FROM public.glossaries WHERE user_id = owner_id) THEN
      RAISE EXCEPTION 'Account data did not cascade';
    END IF;
    BEGIN
      INSERT INTO public.translation_projects(user_id, name)
        VALUES (owner_id, '__stale_session__');
      RAISE EXCEPTION 'Deleted account could save a project';
    EXCEPTION WHEN foreign_key_violation THEN
      NULL;
    END;
    BEGIN
      INSERT INTO public.glossaries(user_id, name, content)
        VALUES (owner_id, '__stale_session__', 'test');
      RAISE EXCEPTION 'Deleted account could save a glossary';
    EXCEPTION WHEN foreign_key_violation THEN
      NULL;
    END;
    RAISE SQLSTATE 'Z0001' USING MESSAGE = 'Rollback regression fixtures';
  EXCEPTION WHEN SQLSTATE 'Z0001' THEN
    NULL;
  END;
END;
$$;