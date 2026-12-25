-- 009_onboarding.sql — trigger de profile + RPC de criação de tenant

-- Trigger: cria profile automaticamente ao cadastrar
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, name, role, status)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    'owner',
    'active'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- RPC: cria tenant + vincula profile do usuário logado
CREATE OR REPLACE FUNCTION public.create_tenant_for_current_user(
  p_name text,
  p_slug text,
  p_open time DEFAULT '09:00',
  p_close time DEFAULT '19:00',
  p_interval int DEFAULT 30
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_tenant_id uuid;
  v_existing uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('error', 'UNAUTHENTICATED');
  END IF;

  SELECT tenant_id INTO v_existing FROM public.profiles WHERE id = v_user_id;
  IF v_existing IS NOT NULL THEN
    RETURN jsonb_build_object('error', 'ALREADY_HAS_TENANT', 'tenant_id', v_existing);
  END IF;

  INSERT INTO public.profiles (id, email, name, role, status)
  VALUES (
    v_user_id,
    (SELECT email FROM auth.users WHERE id = v_user_id),
    COALESCE((SELECT raw_user_meta_data->>'name' FROM auth.users WHERE id = v_user_id),
             (SELECT email FROM auth.users WHERE id = v_user_id)),
    'owner', 'active'
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.tenants (name, slug, segment, status, owner_id, settings)
  VALUES (
    p_name, p_slug, 'salon', 'active', v_user_id,
    jsonb_build_object(
      'open', p_open::text,
      'close', p_close::text,
      'slot_interval', p_interval,
      'timezone', 'America/Sao_Paulo',
      'default_commission_pct', 40
    )
  )
  RETURNING id INTO v_tenant_id;

  UPDATE public.profiles
    SET tenant_id = v_tenant_id, role = 'owner'
    WHERE id = v_user_id;

  RETURN jsonb_build_object('tenant_id', v_tenant_id, 'slug', p_slug);
END $$;

GRANT EXECUTE ON FUNCTION public.create_tenant_for_current_user(text, text, time, time, int) TO authenticated;