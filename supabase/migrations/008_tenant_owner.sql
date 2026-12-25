-- 008_tenant_owner.sql — adiciona owner_id/settings a tenants, commission_pct em services,
-- tenant_id em order_items e cash_movements (para RLS uniforme)
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS owner_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS settings jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.services ADD COLUMN IF NOT EXISTS commission_pct numeric(5,2) NOT NULL DEFAULT 40;

-- order_items: adiciona tenant_id e migra dados existentes
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE;
UPDATE public.order_items oi SET tenant_id = o.tenant_id FROM public.orders o WHERE oi.order_id = o.id AND oi.tenant_id IS NULL;
DELETE FROM public.order_items WHERE tenant_id IS NULL;
ALTER TABLE public.order_items ALTER COLUMN tenant_id SET NOT NULL;

-- cash_movements: idem
ALTER TABLE public.cash_movements ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE;
UPDATE public.cash_movements m SET tenant_id = r.tenant_id FROM public.cash_registers r WHERE m.cash_register_id = r.id AND m.tenant_id IS NULL;
DELETE FROM public.cash_movements WHERE tenant_id IS NULL;
ALTER TABLE public.cash_movements ALTER COLUMN tenant_id SET NOT NULL;

-- payments: garante idempotência
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS idempotency_key text;
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_idem ON public.payments(idempotency_key) WHERE idempotency_key IS NOT NULL;

-- Atualiza policy de tenants para permitir INSERT/UPDATE do próprio owner
DROP POLICY IF EXISTS tenants_self ON public.tenants;
CREATE POLICY tenants_self ON public.tenants FOR ALL
  USING (id = public.current_tenant_id() OR owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- Simplifica RLS de order_items e cash_movements usando tenant_id denormalizado
DROP POLICY IF EXISTS order_items_tenant ON public.order_items;
CREATE POLICY order_items_tenant ON public.order_items FOR ALL
  USING (tenant_id = public.current_tenant_id())
  WITH CHECK (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS cash_movements_tenant ON public.cash_movements;
CREATE POLICY cash_movements_tenant ON public.cash_movements FOR ALL
  USING (tenant_id = public.current_tenant_id())
  WITH CHECK (tenant_id = public.current_tenant_id());