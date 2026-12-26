# RELATÓRIO TÉCNICO CONSOLIDADO — SALÃO EMERALD
## Documento de Transferência de Contexto entre Sessões — Versão 3.0

**Data:** 26/12/2026
**Produto:** Salão Emerald (Emerald Suite)
**Repositório:** https://github.com/PolimataStudio/salon-emerald
**Deploy:** https://polimatastudio.github.io/salon-emerald/
**Backend:** https://hzmbkomxvxrptagdssct.supabase.co
**Status geral:** Produção real em operação — MVP maduro para estabelecimentos reais.

---

## 1. IDENTIDADE E STACK

- **Produto ativo:** Salão Emerald (gestão para salões de beleza)
- **Promessa:** "Seu salão, sem planilha."
- **Público:** Salões e studios de 1–25 profissionais
- **Modelo:** SaaS multi-tenant, assinatura mensal com trial gratuito 72h
- **Stack:** HTML5 semântico, CSS3, JavaScript ES Modules (sem framework, sem build step), Supabase (PostgreSQL + Auth + RLS + RPC + Realtime), GitHub Pages em subdiretório `/salon-emerald/`.
- **PWA:** manifest removido; Service Worker `emerald-v6` em modo **network-first** para HTML/JS/CSS (garante código atualizado; cache vira fallback offline). Bypass para `/rest/`, `/auth/` e `config.env.js`.
- **Modo demo:** removido da interface pública. O mock em `js/core/supabase.js` permanece apenas como fallback se `config.env.js` estiver ausente; não há rota `#/demonstracao` nem links públicos para demo.
- **Chave Supabase:** `js/config.env.js` **deve** usar a chave **`anon` legada** (JWT iniciando em `eyJ...`), pois o SDK `@supabase/supabase-js@2.45.4` rejeita a nova chave `sb_publishable_...` com 401.

### Decisões arquiteturais ativas
- JS nativo sem framework (ADR-003 mantido)
- Supabase/PostgreSQL (ADR-004 mantido)
- Reserva por RPC transacional (ADR-005 mantido)
- Exclusion constraint no PostgreSQL para sobreposição (ADR-006 mantido)
- RLS em todas as tabelas de domínio (ADR-007 mantido)
- Multi-serviço por reserva via `bookings.services jsonb` + `service_ids uuid[]` (novo em Etapa 3.1)
- Timezone do tenant interpretado no cliente via `tenantLocalToUTC` + no servidor via `settings->>'timezone'` (novo em Etapa 3.1)
- Trigger `ensure_booking_client` para auto-cliente (novo em Etapa 3.1)
- Trigger `set_tenant_id_if_null` para preencher `tenant_id` em inserts do admin (novo em Etapa 3.2)

---

## 2. ESTRUTURA DE ARQUIVOS (ESTADO ATUAL)
salon-emerald/
├── index.html (sem manifest; app.js carregado 1x)
├── sw.js (cache emerald-v6, network-first)
├── .nojekyll (obrigatório no GH Pages)
├── README.md
├── ASSET_CREDITS.md
├── AUDIT_REPORT_v3.0.md (este documento)
├── TEST_CHECKLIST_ETAPA7.md (checklist de regressão)
│
├── assets/logo/salon-emerald.svg
│
├── css/
│ ├── tokens.css
│ ├── global.css
│ ├── components.css (+ trial-cta, trial-banner, batch-toolbar, import-list, exit-intent, support-*, op-shell, birthday-row, checkbox-cell)
│ └── layouts.css
│
├── js/
│ ├── config.js (APP_VERSION, SUPPORT_WHATSAPP, SUPPORT_EMAIL)
│ ├── config.env.js (SUPABASE_URL, SUPABASE_ANON_KEY, PUBLIC_URL)
│ ├── app.js (bootstrap sem demo; rotas registradas; importa toastInfo; rota /app/operacional retorna cleanup)
│ ├── router.js (query string mesclada em params; cleanup preservado)
│ ├── core/
│ │ ├── supabase.js (cliente real + mock fallback com todos os RPCs)
│ │ ├── auth.js
│ │ ├── store.js
│ │ └── permissions.js
│ ├── utils/
│ │ ├── dom.js (h/mount aceitam number/boolean como texto)
│ │ ├── format.js (currency, percent, initials, phoneBR, phoneE164BR)
│ │ ├── date.js (todayISO local, toLocalISO, addDaysISO, weekdayShort, tenantLocalToUTC)
│ │ ├── validation.js
│ │ ├── url.js (publicBookingUrl canônico)
│ │ └── contacts.js (normalizePhoneBR, parseVCard, parseCSV, pickContactsFromDevice)
│ ├── services/booking.js (getAvailability, createPublicBooking, cancelPublicBooking, getPublicBusiness)
│ ├── components/
│ │ ├── toast.js
│ │ ├── modal.js
│ │ ├── empty.js
│ │ └── exitIntent.js (initExitIntent, retorna cleanup)
│ └── pages/
│ ├── public/
│ │ ├── home.js (nav sem demo; CTA "Comece grátis"; seção trial-cta; initExitIntent)
│ │ ├── plans.js (plano Comece Grátis 72h + 4 pagos; initExitIntent)
│ │ ├── login.js
│ │ ├── signup.js
│ │ ├── recover.js
│ │ ├── legal.js
│ │ └── booking.js (multi-serviço, REQUESTED + WhatsApp, tenantLocalToUTC)
│ └── admin/
│ ├── _shell.js (sidebar + badge dinâmico de trial + nav com Modo Operacional)
│ ├── onboarding.js (professionals com status:'active'; check de erro; limite de trial)
│ ├── dashboard.js (KPIs + link público + banner de trial + aniversariantes + Modo Operacional)
│ ├── operational.js (Modo Operacional fullscreen + Realtime + polling + cleanup)
│ ├── agenda.js (navegação por data; timezone; ends_at; confirmar requested; remoção em lote)
│ ├── clients.js (CRUD + importação de contatos + remoção em lote + selectionMode preservado)
│ ├── professionals.js (CRUD + remoção em lote; bloqueio de trial)
│ ├── services.js (CRUD + remoção em lote)
│ ├── orders.js (item_type:'service'; commission_pct; .insert().select().single(); .update().eq())
│ ├── cash.js (abrir/sangria/suprimento/fechar; .update().eq())
│ ├── commissions.js (string conversion para h(); checagem de erro)
│ ├── reports.js (string conversion; checagem de erro)
│ └── settings.js (WhatsApp, TTL, trialCard, exportTenantData, suporte, chamados recentes)
│
└── supabase/migrations/
├── 001_extensions.sql
├── 002_core.sql
├── 003_catalog.sql
├── 004_booking.sql
├── 005_orders.sql
├── 006_rls.sql
├── 007_rpc.sql
├── 008_tenant_owner.sql
├── 009_onboarding.sql
├── 010_trial.sql
├── 011_whatsapp_booking.sql
├── 012_fix_public_and_professionals.sql
├── 013_fix_rls_and_public_booking.sql
├── 014_fix_pgcrypto_and_auto_tenant.sql
├── 015_fix_timezone_auto_client.sql
├── 016_orders_schema_fix.sql
├── 017_order_items_commission.sql
├── 018_order_items_item_type.sql
├── 019_trial_limit_enforce.sql
├── 020_multi_service_and_tz.sql
├── 021_fix_create_public_booking_ambiguity.sql
├── 022_etapa4_clients_import_batch.sql
├── 023_etapa5_operational_birthdays.sql
└── 024_etapa6_support_and_exit.sql
---

---

## 3. BANCO DE DADOS (ESTADO ATUAL)

### 3.1 Tabelas principais

| Tabela | Campos-chave | Observações |
|---|---|---|
| `tenants` | id, name, slug, segment, status, owner_id, settings (jsonb), **subscription_status, trial_started_at, trial_ends_at, plan_id** | `settings`: `open, close, slot_interval, timezone, default_commission_pct, whatsapp, pending_ttl_minutes` |
| `units` | id, tenant_id, name, timezone | Multi-unidade preparado |
| `profiles` | id (= auth.uid), tenant_id, role, status | `role`: owner/admin/manager/reception/professional/finance |
| `clients` | id, tenant_id, name, phone, **phone_norm**, email, birth_date, notes, marketing_consent, **source**, deleted_at | `source`: manual/booking/import_vcf/import_csv/contact_picker. Índice único parcial em `(tenant_id, phone_norm)` para ativos com telefone |
| `professionals` | id, tenant_id, name, **specialties[]**, color, **status** (`active`/`inactive`) | Não existe coluna `active` (removida no JS) |
| `services` | id, tenant_id, name, duration_minutes, price, **commission_pct**, active | `commission_pct` default 40 |
| `bookings` | id, tenant_id, **client_id**, client_name, client_phone, professional_id, service_id, **services jsonb**, starts_at, ends_at, time_range (gerado), status, source, idempotency_key, confirmation_token, **expires_at** | `status`: requested/pending_payment/confirmed/in_progress/completed/cancelled/no_show/expired. Exclusion constraint `bookings_no_overlap` |
| `orders` | id, tenant_id, **client_name, client_phone, subtotal, discount, total, payment_method, closed_at** | Colunas adicionadas em 016 |
| `order_items` | id, tenant_id, order_id, service_id, **item_type** (NOT NULL default 'service'), name, professional_id, unit_price, quantity, total, **commission_pct** | tenant_id denormalizado para RLS |
| `cash_registers` | id, tenant_id, status, opening_amount, closing_amount, opened_at, closed_at | — |
| `cash_movements` | id, tenant_id, cash_register_id, type (sale/sangria/suprimento), amount, method, notes, created_at | tenant_id denormalizado |
| `audit_logs` | id, tenant_id, user_id, action, entity, entity_ids uuid[], quantity, reason, result jsonb, created_at | Populado por RPC `batch_remove_entities` e `create_support_request` |
| `support_requests` | id, **protocol** (unique), tenant_id, user_id, subject, category, description, module, priority, status, contact_extra, created_at, updated_at | Protocolo `SUP-YYYYMMDD-XXXXXX` |

### 3.2 Triggers ativos

| Trigger | Tabela | Função |
|---|---|---|
| `trg_set_tenant_id` | todas as tabelas de domínio + audit_logs + support_requests | `set_tenant_id_if_null()` — preenche `new.tenant_id` via `current_tenant_id()` |
| `trg_link_owner_profile` | tenants (after insert) | `link_owner_profile()` — atualiza `profiles.tenant_id` do owner |
| `trg_ensure_booking_client` | bookings (before insert) | `ensure_booking_client()` — busca/cria cliente por telefone normalizado; reativa arquivados; não bloqueia em trial cheio |
| `trg_clients_set_phone_norm` | clients (before insert/update of phone) | `clients_set_phone_norm()` — atualiza `phone_norm` |
| `trg_enforce_professional_limit` | professionals (before insert) | `enforce_professional_limit()` — bloqueia 2º pro em trial; bloqueia inserts em assinatura inativa |
| `trg_enforce_client_limit` | clients (before insert) | `enforce_client_limit()` — bloqueia 6º cliente em trial; bloqueia inserts em assinatura inativa |
| `trg_support_requests_updated_at` | support_requests (before update) | `set_updated_at()` |

### 3.3 RPCs críticas

| RPC | Assinatura | Propósito |
|---|---|---|
| `current_tenant_id()` | → uuid | Helper RLS com fallback owner_id |
| `current_role()` | → text | Role do usuário autenticado |
| `effective_subscription_status(tenant_id)` | → text | `trial` expirado → `expired` |
| `normalize_phone_br(p text)` | → text | Normalização canônica BR |
| `expire_pending_bookings(tenant_id default null)` | → int | Expira `requested` vencidos |
| `get_public_business(slug text)` | → jsonb | Serviços, profissionais, whatsapp, settings |
| `get_availability(tenant_slug, service_ids uuid[], professional_id, date)` | → jsonb | Slots com TZ do tenant, ignora expirados |
| `create_public_booking(tenant_slug, service_ids uuid[], professional_id, starts_at, client jsonb, idempotency_key)` | → jsonb | Reserva atômica → REQUESTED; idempotência; retry em exclusion_violation |
| `cancel_public_booking(token, reason)` | → jsonb | Cancelamento por token |
| `create_tenant_for_current_user(p_name, p_slug, p_open, p_close, p_interval)` | → jsonb | Onboarding atômico em trial |
| `get_operational_agenda(p_date date default null)` | → jsonb | Agenda minimizada (sem valores); `FORBIDDEN` para roles fora da allowlist |
| `get_birthdays_today()` | → jsonb | Aniversariantes por timezone do tenant |
| `batch_remove_entities(p_entity text, p_ids uuid[], p_reason text)` | → jsonb | Remoção em lote transacional (clients→arquivar; professionals→inactive; services→inactive; bookings→delete/cancel/preserve) + audit |
| `create_support_request(p_subject, p_category, p_description, p_module, p_priority, p_contact_extra)` | → jsonb | Chamado com protocolo único + auditoria |
| `handle_new_user()` | trigger | Cria profile automaticamente |

### 3.4 RLS

Todas as tabelas de domínio têm RLS habilitada com policy `for all using (tenant_id = current_tenant_id()) with check (tenant_id = current_tenant_id())`. `tenants` permite `id = current_tenant_id() OR owner_id = auth.uid()`. `audit_logs` e `support_requests` seguem o padrão `tenant_id = current_tenant_id()`.

---

## 4. ROTAS

### Públicas
| Rota | Handler | Status |
|---|---|---|
| `#/` | renderHome | ✅ (com initExitIntent) |
| `#/planos` | renderPlans | ✅ (com initExitIntent) |
| `#/entrar` | renderLogin | ✅ |
| `#/criar-conta` | renderSignup | ✅ |
| `#/recuperar-senha` | renderRecover | ✅ |
| `#/redefinir` | redirect para `/entrar` | placeholder |
| `#/termos`, `#/privacidade`, `#/cookies` | renderLegal | ✅ marcador |
| `#/agendar/:slug` | renderBookingPublic | ✅ multi-serviço + WhatsApp |

### Administrativas (requireAuth)
| Rota | Handler |
|---|---|
| `#/app/onboarding` | renderOnboarding |
| `#/app/dashboard` | renderDashboard (KPIs + aniversariantes + Modo Operacional) |
| `#/app/operacional` | renderOperational (retorna cleanup) |
| `#/app/agenda` | renderAgenda |
| `#/app/clientes` | renderClients |
| `#/app/profissionais` | renderProfessionals |
| `#/app/servicos` | renderServices |
| `#/app/atendimentos` | renderOrders |
| `#/app/caixa` | renderCash |
| `#/app/comissoes` | renderCommissions |
| `#/app/relatorios` | renderReports |
| `#/app/configuracoes` | renderSettings (inclui suporte) |

### Removidas
`#/demonstracao`, `renderDemo`, `js/pages/public/demo.js`.

---

## 5. FLUXOS FUNCIONAIS (RESUMO POR ETAPA)

### Etapa 1 — Deploy, URL, Supabase
- `publicBookingUrl` canônica (preserva `/salon-emerald/`)
- Sem auto-login demo em produção
- Badge "Modo demo" só quando `isMock()`
- SW v3+ com bypass de `config.env.js`

### Etapa 2 — Planos, trial, conversão
- Página de planos: "Comece Grátis 72h" + 4 pagos; copy comercial
- Trial 72h controlado no backend (`subscription_status`, `trial_ends_at`)
- Limites em triggers (`TRIAL_LIMIT_PROFESSIONALS`, `TRIAL_LIMIT_CLIENTS`)
- Banner de trial no dashboard; badge no sidebar
- Exportação de dados do tenant em Configurações
- Nav pública simplificada (Planos, Entrar); CTA "Comece grátis" na seção trial-cta da home

### Etapa 3 — WhatsApp e clientes
- Campo WhatsApp em Configurações (`tenants.settings.whatsapp`), validado
- `pending_ttl_minutes` configurável
- Botão "Confirmar agendamento" registra `requested` + abre `wa.me` com mensagem pré-preenchida
- Mensagem contém: estabelecimento, cliente, telefone, serviços, profissional, data, horário, duração, valor, ID da solicitação
- Fallback para popup bloqueado (botão manual + mensagem copiável)
- Agenda exibe `requested` com botão Confirmar; expirados como "expirado"
- TTL via `expires_at` + `expire_pending_bookings`

### Etapa 3.1 — Multi-serviço + timezone
- `bookings.services jsonb` (array de serviços)
- `get_availability(service_ids uuid[])` soma durações
- `create_public_booking(service_ids uuid[])` → REQUESTED com `services` no payload
- `tenantLocalToUTC` no cliente (`booking.js` e `agenda.js`) evita deslocamento 14h→11h

### Etapa 4 — Clientes automáticos, importação, remoção em lote
- `normalize_phone_br` + `phone_norm` + índice único parcial
- `ensure_booking_client` reforçado (reaproveita arquivados, não bloqueia em trial)
- `clients.source` (manual/booking/import_vcf/import_csv/contact_picker)
- Importação: Contact Picker API (quando suportada) + `.vcf` + `.csv` + colagem manual; pré-visualização com detecção de duplicidades; seleção dos que importar; `audit_logs` com `action='import_contacts'`
- Remoção em lote em Clientes/Profissionais/Serviços/Agenda via RPC `batch_remove_entities`:
  - Clientes: arquivamento lógico (`deleted_at`)
  - Profissionais: `status='inactive'`
  - Serviços: `active=false`
  - Agendamentos: exclui `requested/pending_payment/expired`; cancela `confirmed/in_progress`; preserva `completed/no_show/cancelled`
- Estado de `selectionMode` preservado entre re-renders (módulo-level)
- `MutationObserver` removido do modal de importação (corrige loop)

### Etapa 5 — Modo Operacional e aniversariantes
- Tela `#/app/operacional`: fullscreen dark, sem valores/financeiro, minimiza cliente (`Ana C.`), agrupa em "Agora e próximos" / "Anteriores e concluídos"
- Realtime Supabase + polling 30s + online/offline
- `Fullscreen API` + botão Atualizar + Voltar ao painel
- RPC `get_operational_agenda` (checa role; minimiza nome)
- Card "Aniversariantes de hoje" no Dashboard (só aparece se houver); botão WhatsApp apenas se `marketing_consent`
- RPC `get_birthdays_today` (timezone-aware)
- Nav no sidebar: "Modo Operacional"
- Cleanup do router ao sair

### Etapa 6 — Suporte e exit intent
- Tabela `support_requests` com protocolo `SUP-YYYYMMDD-XXXXXX` único
- RPC `create_support_request` grava chamado + audit_logs
- Modal em Configurações: form → revisão → envio → protocolo + canal externo (WhatsApp/e-mail se configurado; senão aviso honesto)
- Lista de "Chamados recentes" em Configurações
- Exit intent ético:
  - Desktop: `mouseleave` pelo topo (após 5s arm)
  - Mobile: scroll após 15s (> 60% viewport)
  - 1x por sessão (sessionStorage); supressão 24h ao "Agora não" (localStorage)
  - Não dispara em admin, booking, forms críticos, nem usa `beforeunload`
  - Retorna cleanup para o router

---

## 6. SEGURANÇA E RLS

- `service_role` nunca no frontend; `.env` nunca commitado; `config.env.js` contém apenas dados públicos
- RLS em todas as tabelas; `current_tenant_id()` deriva de `auth.uid()`
- Triggers de validação no banco (limites de trial, auto-cliente, normalização de telefone)
- RPCs com `SECURITY DEFINER` + `set search_path = public` + `GRANT EXECUTE` restrito a `anon`/`authenticated` conforme o caso
- Idempotência em bookings (`idempotency_key`) e support (`protocol`)
- Exclusion constraint `bookings_no_overlap` no PostgreSQL (garantia atômica)
- Auditoria em `audit_logs` para operações destrutivas (`batch_remove_entities`) e criação de chamados
- Chamados de suporte isolados por tenant

---

## 7. DESIGN SYSTEM

Tokens inalterados (ver `css/tokens.css`). Cores Salon (`--salon-ink`, `--salon-emerald`, `--salon-emerald-dark`, `--salon-rose`, `--salon-ivory`, `--salon-surface`, `--salon-line`, `--salon-muted`), semânticas (`--success`, `--warning`, `--danger`, `--info`), tipografia Manrope + Cormorant Garamond.

Componentes adicionados nas Etapas 1–6:
- `.trial-cta`, `.trial-cta__eyebrow`, `.trial-cta__benefits`, `.trial-cta__benefit`, `.trial-cta__actions`, `.trial-cta__fineprint`
- `.trial-banner`, `.trial-banner--active`, `.trial-banner--expired`
- `.badge--requested`
- `.batch-toolbar`, `.checkbox-cell`
- `.import-source`, `.import-list`, `.import-item`, `.import-item__info/name/phone`, `.import-summary`
- `.exit-intent`, `.exit-intent__icon/title/text/actions`
- `.support-auto`, `.support-auto__row`, `.support-review`, `.support-review__row/desc`, `.support-success`, `.support-success__icon`, `.support-protocol`, `.support-list`, `.support-item`, `.support-item__main/subject/meta/date`
- `.op-shell`, `.op-wrap`, `.op-header`, `.op-establishment`, `.op-date`, `.op-clock`, `.op-conn`, `.op-actions`, `.op-body`, `.op-section`, `.op-section__title`, `.op-grid`, `.op-card` (com variantes `--pending/--confirmed/--in_progress/--completed/--cancelled/--no_show/--expired/--late`), `.op-card__time/body/client/service/pro/status`, `.op-empty`, `.op-error`, `.op-loading`
- `.card--birthdays`, `.birthday-row`, `.birthday-row__info/actions`

---

## 8. DEPLOY E OPERAÇÃO

- **Repositório:** `https://github.com/PolimataStudio/salon-emerald` (branch `main` publica em GH Pages)
- **`.nojekyll` obrigatório** (arquivos com `_` como `_shell.js`)
- **`js/config.env.js` deve conter:**
  ```js
  window.__EMERALD_ENV__ = {
    SUPABASE_URL: "https://hzmbkomxvxrptagdssct.supabase.co",
    SUPABASE_ANON_KEY: "eyJ...",  // chave anon legada (JWT)
    PUBLIC_URL: "https://polimatastudio.github.io/salon-emerald",
    SUPPORT_WHATSAPP: "",   // opcional: telefone do suporte (com DDI)
    SUPPORT_EMAIL: "",      // opcional: e-mail do suporte
  };

---

Service Worker: emerald-v6. Em mudanças futuras de JS, ou aguarde o SW atualizar (skipWaiting) ou faça hard-refresh + limpeza de cache.

Tempo de rebuild do GH Pages: 1–2 minutos após push.

9. RISCOS RESIDUAIS E PENDÊNCIAS
9.1 Riscos catalogados (baixo impacto)
config.env.js e a chave anon: se algum projeto Supabase rotacionar chaves JWT, será necessário atualizar config.env.js. O erro se manifesta como 401 Invalid API key em todos os requests.

Service Worker em clientes antigos: se algum usuário ainda tem emerald-v1/v2, o primeiro acesso após o deploy pode servir JS antigo. Mitigação: bump de cache nas versões + skipWaiting/clients.claim. Como v5+ é network-first, o problema é transiente.

Timezone de bookings antigos: bookings criados antes da Etapa 3.1 (com ISO sem TZ) podem exibir horários deslocados. Recomendado em ambiente de teste limpar bookings antigos ou revalidar visualmente.

professional no Modo Operacional: a allowlist inclui professional (para permitir que cada profissional veja a agenda do dia). Se o negócio exigir restrição, ajustar em get_operational_agenda.

pending_ttl_minutes muito alto/baixo: default 15 min. Validado em UI (5–120). Expiração real depende do expire_pending_bookings chamado em get_availability e create_public_booking.

Mensagens do WhatsApp com caracteres especiais: encodeURIComponent no cliente garante codificação.

Importação de contatos em trial com 5 clientes: o loop de importação para no limite (erro TRIAL_LIMIT_CLIENTS), preservando os já importados. Comportamento correto, mas o usuário deve entender o motivo do erro.

create_support_request com notificação externa desabilitada: o registro é persistido, mas o usuário vê a mensagem honesta de que a notificação externa não está habilitada. Quando SUPPORT_WHATSAPP ou SUPPORT_EMAIL forem preenchidos, botões adicionais aparecem.

9.2 Pendências de negócio (fora do refinamento)
Preços comerciais finais e plano "Rede" (sob consulta) a definir

Nome definitivo da marca (Salão Emerald é provisório)

Provedor de e-mail transacional (Resend/SendGrid/Postmark)

PSP (Pagar.me/Mercado Pago/Stripe/Iugu)

NFS-e (provedor municipal)

Observabilidade (Sentry/LogRocket)

Módulos de produto: financeiro consolidado, produtos/estoque, ficha técnica, integrações WhatsApp API/PSP/NFS-e, Barber Emerald

9.3 Itens em produção que devem ser checados periodicamente
subscription_status de cada tenant

pending_ttl_minutes em tenants.settings

whatsapp por tenant

Existência de audit_logs crescendo (monitoramento de operações destrutivas)

Chamados em support_requests com status='open'

10. RUNBOOK DE RETOMADA (NOVA SESSÃO)
10.1 Perguntas para o proprietário
Todas as migrations 001–024 foram aplicadas no SQL Editor do Supabase? (rodar query de verificação da seção 10.2)

js/config.env.js em produção está com a chave anon legada (eyJ...) e com PUBLIC_URL terminando em /salon-emerald?

O botão "Abrir chamado de suporte" em Configurações registra chamados reais? (teste ponta a ponta)

O Modo Operacional (#/app/operacional) atualiza em tempo real (Realtime) ou via polling 30s?

O exit intent aparece na Home/Planos após 5s em desktop; e após 15s + scroll em mobile?

10.2 Queries de verificação rápida no SQL Editor

-- Funções críticas presentes
select proname from pg_proc
where pronamespace = 'public'::regnamespace
  and proname in (
    'current_tenant_id','current_role','effective_subscription_status',
    'normalize_phone_br','expire_pending_bookings',
    'get_public_business','get_availability','create_public_booking','cancel_public_booking',
    'create_tenant_for_current_user',
    'get_operational_agenda','get_birthdays_today',
    'batch_remove_entities','create_support_request'
  )
order by proname;
-- Esperado: 14 linhas.

-- Triggers críticos
select tgname, tgrelid::regclass
from pg_trigger
where tgname in (
  'trg_set_tenant_id','trg_link_owner_profile','trg_ensure_booking_client',
  'trg_clients_set_phone_norm','trg_enforce_professional_limit',
  'trg_enforce_client_limit','trg_support_requests_updated_at'
)
order by tgname, tgrelid::regclass;

-- Colunas adicionadas em 016/017/018
select table_name, column_name
from information_schema.columns
where table_schema='public'
  and (
    (table_name='orders' and column_name in ('client_name','client_phone','subtotal','discount','total','payment_method','closed_at'))
    or (table_name='order_items' and column_name in ('item_type','commission_pct','service_id','professional_id','name'))
    or (table_name='bookings' and column_name in ('services','expires_at'))
    or (table_name='clients' and column_name in ('phone_norm','source'))
  )
order by table_name, column_name;

-- Tabela support_requests
select count(*) as support_requests_count from public.support_requests;

10.3 Se precisar continuar o refinamento
Siga a ordem do PROMPT EMERALD REFINEMENT.txt (Etapas 0–7 já concluídas).

Novas funcionalidades devem entrar como Etapa 8+ com migrations numeradas a partir de 025_....

Regras de ouro:

.update(patch).eq('id', ...), .delete().eq('id', ...)

.insert(payload).select().single() quando precisar do objeto retornado

Sempre ISO UTC para starts_at/ends_at; toLocalISO/tenantLocalToUTC para exibição/cálculo

professionals.status='active' (nunca active:true)

order_items.item_type='service' e commission_pct numérico

Não recriar modo demo nem manifest

Migrations idempotentes + notify pgrst, 'reload schema' no final

11. CHANGELOG CONSOLIDADO
Etapa 0 — Auditoria
Diagnóstico dos defeitos D1–D8 (app.js duplicado, updates sem .eq(), imports ausentes, PUBLIC_URL default errado, auto-login demo).

Etapa 1 — Deploy, URL, Supabase
index.html sem duplicação, config.js com PUBLIC_URL vazio, url.js canônica, app.js sem auto-login, dashboard.js importa toastError, clients.js/services.js com .eq('id'), _shell.js com badge de demo, sw.js v3, config.env.js template.

Etapa 2 — Planos, trial, conversão
Migration 010; mock com trial e limites; plans.js com "Comece Grátis"; home.js com trial-cta; dashboard.js com banner; _shell.js com badge trial; settings.js com trialCard/exportTenantData; onboarding.js bloqueia 2º pro em trial; CSS trial.

Etapa 3 — WhatsApp
Migration 011; format.js com phoneE164BR; mock com expirePendingBookings/whatsapp/REQUESTED; settings.js com WhatsApp/TTL; booking.js com REQUESTED + WhatsApp + fallback; agenda.js com badge requested + Confirmar; CSS .badge--requested.

Etapa 3.1 — Multi-serviço + timezone
Migration 020; date.js com tenantLocalToUTC; services/booking.js com serviceIds; booking.js com seleção múltipla e TZ; agenda.js com TZ.

Etapa 4 — Clientes, importação, remoção em lote
Migration 022 (com dedupe antes do índice único); contacts.js novo; clients.js/professionals.js/services.js/agenda.js com selectionMode em escopo de módulo; supabase.js mock com RPC e auto-cliente.

Etapa 5 — Modo Operacional + aniversariantes
Migration 023; operational.js novo; dashboard.js com aniversariantes e card de Modo Operacional; _shell.js nav + ícone monitor; app.js rota /app/operacional retornando cleanup; mock com get_operational_agenda/get_birthdays_today; CSS .op-shell + birthdays.

Etapa 6 — Suporte + exit intent
Migration 024; config.js com APP_VERSION, SUPPORT_*; exitIntent.js novo; settings.js com modal de suporte + lista de chamados; home.js/plans.js com initExitIntent; mock com create_support_request; CSS support + exit intent.

12. VERIFICAÇÃO FINAL
Antes de considerar o refinamento concluído, execute o TEST_CHECKLIST_ETAPA7.md em produção. Ele cobre:

URL + subdiretório + Supabase real (10.1)

Comercial: planos, trial, limites (10.2)

WhatsApp + estados de reserva (10.3)

Clientes: auto, importação, duplicidades (10.4)

Operações em lote + integridade histórica (10.5)

Modo Operacional + Fullscreen + Realtime (10.6)

Aniversariantes + timezone (10.7)

Suporte + Exit Intent (10.8)

Responsividade 360–1440px (10.9)

Segurança: RLS, isolamento, chaves, auditoria (10.10)

Fim do relatório técnico consolidado v3.0.


---

## 7.3. Arquivo 2 — `TEST_CHECKLIST_ETAPA7.md`

Crie o arquivo na raiz do projeto com o conteúdo abaixo.

```markdown
# TEST CHECKLIST — ETAPA 7 (AUDITORIA FINAL E REGRESSÃO)
**Salão Emerald v3.0** — Verificação ponta a ponta em produção.

**Como usar:**
- Marque `[x]` conforme validar cada item.
- Itens com **SQL** devem ser executados no SQL Editor do Supabase.
- Itens com **Console** devem ser executados no DevTools do navegador.
- Itens com **UI** são verificações visuais manuais.
- Prioridades: 🔴 bloqueante · 🟠 importante · 🟢 desejável.

---

## 10.1 URL e Supabase 🔴

- [ ] **10.1.1** Abrir `https://polimatastudio.github.io/salon-emerald/` sem erros no console (fora avisos de extensão).
- [ ] **10.1.2** Console: `window.__EMERALD_ENV__` retorna objeto com `SUPABASE_URL`, `SUPABASE_ANON_KEY` (`eyJ...`), `PUBLIC_URL`.
- [ ] **10.1.3** UI: Dashboard exibe link público terminando em `/salon-emerald/#/agendar/<slug>`.
- [ ] **10.1.4** UI: botão Copiar copia exatamente o mesmo endereço exibido.
- [ ] **10.1.5** UI: abrir o link copiado em aba anônima carrega o estabelecimento (não 404).
- [ ] **10.1.6** UI: abrir em outro dispositivo/navegador carrega o estabelecimento real.
- [ ] **10.1.7** UI: sem modo demo — nenhum aviso `[Emerald] Supabase não configurado` no console.
- [ ] **10.1.8** SQL: `select count(*) from public.tenants;` > 0.
- [ ] **10.1.9** SQL: `select proname from pg_proc where pronamespace='public'::regnamespace and proname in ('get_public_business','get_availability','create_public_booking','get_operational_agenda','get_birthdays_today','batch_remove_entities','create_support_request');` retorna 7 linhas.
- [ ] **10.1.10** Console: `navigator.serviceWorker.controller` presente; SW cache `emerald-v6`.

---

## 10.2 Comercial: planos, trial, limites 🔴

- [ ] **10.2.1** UI: `#/planos` mostra "Comece Grátis" + 4 pagos; sem "Preços de hipótese".
- [ ] **10.2.2** UI: Home nav tem apenas Planos e Entrar; hero CTA "Comece grátis".
- [ ] **10.2.3** UI: Home exibe seção `trial-cta` após "Sua agenda está pronta para hoje".
- [ ] **10.2.4** UI: Signup novo → onboarding → concluir → tenant em `subscription_status='trial'`.
- [ ] **10.2.5** SQL: `select subscription_status, trial_ends_at from public.tenants where slug='<novo-slug>';` mostra `trial` e expiração ~72h.
- [ ] **10.2.6** UI: Profissionais → Novo profissional (2º) bloqueado com toast `TRIAL_LIMIT_PROFESSIONALS`.
- [ ] **10.2.7** UI: Clientes → Novo cliente (6º) bloqueado com toast `TRIAL_LIMIT_CLIENTS`.
- [ ] **10.2.8** UI: Serviços sem limite no trial.
- [ ] **10.2.9** UI: Dashboard exibe banner "Teste gratuito — X dias/horas restantes".
- [ ] **10.2.10** UI: sidebar exibe badge "Teste · Xh".
- [ ] **10.2.11** SQL (simular expiração): `update tenants set trial_ends_at = now() - interval '1 hour' where slug='<novo-slug>';`
  - [ ] **10.2.11a** UI: Dashboard mostra banner "Período de teste encerrado".
  - [ ] **10.2.11b** UI: inserts em professionals/clients/services/bookings são bloqueados com `SUBSCRIPTION_INACTIVE`.
  - [ ] **10.2.11c** UI: leitura dos dados permanece.
  - [ ] **10.2.11d** UI: botão "Exportar dados" baixa JSON com tenant + dados.

---

## 10.3 WhatsApp e estados 🔴

- [ ] **10.3.1** UI: Configurações → salvar WhatsApp inválido (`123`) → toast de erro.
- [ ] **10.3.2** UI: salvar WhatsApp válido (`(84) 99999-9999`) persiste como `84999999999`.
- [ ] **10.3.3** UI: salvar `+55 84 99999-9999` persiste como `5584999999999`.
- [ ] **10.3.4** UI: agendamento público multi-serviço (2+ serviços) → Continuar → escolher pro → data/hora → confirmar.
- [ ] **10.3.5** UI: tela "Solicitação registrada!" com botão "Abrir WhatsApp".
- [ ] **10.3.6** UI: clicar "Abrir WhatsApp" abre `wa.me/<e164>` com mensagem pré-preenchida (nome do estabelecimento, cliente, telefone, serviços, profissional, data, horário, duração, valor, ID).
- [ ] **10.3.7** Console (simular popup bloqueado): `window.open = () => null;` → clicar "Abrir WhatsApp" mostra toast "Popup bloqueado".
- [ ] **10.3.8** UI: mensagem em `<pre>` pode ser copiada.
- [ ] **10.3.9** SQL: `select status from public.bookings where id='<booking_id>';` permanece `requested` (não vira `confirmed` automaticamente).
- [ ] **10.3.10** UI: dois clientes no mesmo slot → segundo recebe `CONFLICT`.
- [ ] **10.3.11** SQL (simular expiração): `update bookings set expires_at = now() - interval '1 minute' where id='<booking_id>';`
  - [ ] **10.3.11a** UI: `get_availability` do mesmo slot volta a oferecê-lo.
  - [ ] **10.3.11b** UI: Agenda mostra o booking como `expirado` (badge vermelho).
- [ ] **10.3.12** UI: Agenda exibe `requested` com botão Confirmar; clicar → status `confirmed`.

---

## 10.4 Clientes automáticos e importação 🟠

- [ ] **10.4.1** UI: agendamento público com telefone novo → cliente aparece em Clientes com `source='Agendamento'`.
- [ ] **10.4.2** UI: agendamento com mesmo telefone em formato diferente (`84999991111` vs `+55 84 99999-1111`) → reutiliza cliente.
- [ ] **10.4.3** SQL: `select count(*) from public.clients where tenant_id='<tid>' and deleted_at is null and phone_norm='' ;` não deve ser crítico.
- [ ] **10.4.4** SQL: `select tenant_id, phone_norm, count(*) from public.clients where deleted_at is null and phone_norm<>'' group by tenant_id, phone_norm having count(*)>1;` retorna 0 linhas.
- [ ] **10.4.5** UI: Clientes → Importar contatos → Escolher arquivo `.vcf` → pré-visualização com `Novo`/`Já existe`.
- [ ] **10.4.6** UI: `.csv` com cabeçalho `nome;telefone` funciona (delimitador `;`).
- [ ] **10.4.7** UI: colar contatos manualmente (`Ana; 84999991111`) e processar.
- [ ] **10.4.8** UI: importar N selecionados → grava com `source='import_vcf'`/`'import_csv'`/`'contact_picker'`.
- [ ] **10.4.9** SQL: `select * from public.audit_logs where action='import_contacts' order by created_at desc limit 5;` mostra registros recentes.
- [ ] **10.4.10** UI (trial com 5 clientes): importar mais → erro `TRIAL_LIMIT_CLIENTS` e preserva importados.
- [ ] **10.4.11** UI: Contact Picker API — em Chrome Android, botão "Selecionar contatos do celular" aparece; em desktop, mensagem de fallback.

---

## 10.5 Remoção em lote e integridade histórica 🟠

### Clientes
- [ ] **10.5.1** UI: Clientes → Remover cliente → checkboxes aparecem à esquerda.
- [ ] **10.5.2** UI: selecionar 2 → botão "Remover (2)".
- [ ] **10.5.3** UI: clicar "Remover (2)" → modal de confirmação com contagem e consequência.
- [ ] **10.5.4** UI: confirmar → 2 clientes somem da lista.
- [ ] **10.5.5** SQL: `select deleted_at from public.clients where id in ('<id1>','<id2>');` mostra `deleted_at` preenchido.
- [ ] **10.5.6** SQL: `select count(*) from public.audit_logs where action='batch_remove' and entity='clients';` > 0.
- [ ] **10.5.7** UI: agendamentos/comandas/comissões desses clientes intactos.

### Profissionais
- [ ] **10.5.8** UI: Remover profissional → confirmar → `status='inactive'` (SQL).
- [ ] **10.5.9** UI: profissional some do dropdown de novo agendamento e do link público.
- [ ] **10.5.10** SQL: comissões históricas intactas.

### Serviços
- [ ] **10.5.11** UI: Remover serviço → confirmar → `active=false`.
- [ ] **10.5.12** UI: serviço some do catálogo público; comandas antigas preservadas.

### Agenda
- [ ] **10.5.13** UI: Remover agendamento em lote: `requested/pending_payment` excluído; `confirmed/in_progress` cancelado; `completed/no_show` preservado.
- [ ] **10.5.14** UI: toast mostra "Removidos: N · Cancelados: M · Preservados: K".

### Consistência
- [ ] **10.5.15** UI: após cada remoção em lote, `selectionMode` volta a `false`.
- [ ] **10.5.16** SQL: `select count(*) from public.audit_logs where entity='clients' and action='batch_remove';` ≥ 1.

---

## 10.6 Modo Operacional 🟠

- [ ] **10.6.1** UI: sidebar exibe "Modo Operacional" ou dashboard tem botão "Abrir tela operacional".
- [ ] **10.6.2** UI: tela cheia escura com header (nome, data, relógio ao vivo), ações e cards de agendamento do dia.
- [ ] **10.6.3** UI: cliente "Ana Clara" aparece como "Ana C." (minimizado).
- [ ] **10.6.4** UI: sem valores, preços, comissões ou telefone em nenhum lugar.
- [ ] **10.6.5** UI: card `requested` não expirado = "Aguardando confirmação" (laranja).
- [ ] **10.6.6** UI: card `confirmed` futuro = "Confirmado" (verde).
- [ ] **10.6.7** UI: card `confirmed` em andamento = "Em atendimento" (azul, escala 1.01).
- [ ] **10.6.8** UI: card `completed` = "Concluído" (cinza, opacidade).
- [ ] **10.6.9** UI: botão "Tela cheia" chama Fullscreen API.
- [ ] **10.6.10** UI: seções "Agora e próximos" e "Anteriores e concluídos" separadas.
- [ ] **10.6.11** UI: criar agendamento em outra aba → em até 30s aparece na tela operacional (Realtime ou polling).
- [ ] **10.6.12** UI: desligar rede → indicador muda para "Offline"; religar → "Online" + refetch.
- [ ] **10.6.13** Console: ao sair da tela (`Voltar ao painel`), timers e subscriptions são limpos (sem erros de "channel closed").
- [ ] **10.6.14** SQL (segurança): chamar `get_operational_agenda` com outro tenant → dados isolados via `current_tenant_id()`.
- [ ] **10.6.15** Console (segurança): chamar `get_operational_agenda` sem sessão → `{error: 'UNAUTHENTICATED'}`.

---

## 10.7 Aniversariantes 🟢

- [ ] **10.7.1** UI: cadastrar cliente com `birth_date` = hoje + `marketing_consent=true`.
- [ ] **10.7.2** UI: Dashboard exibe card "Aniversariantes de hoje" com nome e botão "Enviar parabéns".
- [ ] **10.7.3** UI: cliente com `marketing_consent=false` aparece sem o botão de WhatsApp.
- [ ] **10.7.4** UI: sem aniversariantes → card não aparece.
- [ ] **10.7.5** UI: cliente arquivado (`deleted_at`) não aparece.
- [ ] **10.7.6** SQL: `select * from public.clients where tenant_id='<tid>' and deleted_at is null and extract(month from birth_date)=extract(month from current_date) and extract(day from birth_date)=extract(day from current_date);` confere com o card.
- [ ] **10.7.7** UI: fuso diferente do cliente — `get_birthdays_today` usa timezone do tenant (`America/Sao_Paulo`).

---

## 10.8 Suporte e Exit Intent 🟠

### Suporte
- [ ] **10.8.1** UI: Configurações → "Abrir chamado de suporte" abre modal.
- [ ] **10.8.2** UI: submit com campos vazios → toast de erro.
- [ ] **10.8.3** UI: preencher e "Revisar chamado" → mostra resumo + dados automáticos (estabelecimento, ID, usuário, data/hora, versão).
- [ ] **10.8.4** UI: "Confirmar envio" → protocolo `SUP-YYYYMMDD-XXXXXX` exibido.
- [ ] **10.8.5** UI: botão "Copiar protocolo" funciona.
- [ ] **10.8.6** UI: se `SUPPORT_WHATSAPP`/`SUPPORT_EMAIL` vazios → mensagem honesta (registro salvo, notificação não habilitada).
- [ ] **10.8.7** UI: se configurados → botões de WhatsApp/e-mail com protocolo pré-preenchido.
- [ ] **10.8.8** SQL: `select protocol, subject, status from public.support_requests order by created_at desc limit 3;` mostra chamados recentes.
- [ ] **10.8.9** SQL: `select * from public.audit_logs where action='support_request_created' order by created_at desc limit 3;`.
- [ ] **10.8.10** UI: "Chamados recentes" em Configurações lista os 5 últimos.
- [ ] **10.8.11** Console (segurança): chamar `sb.rpc('create_support_request', {...})` sem sessão → `UNAUTHENTICATED`.
- [ ] **10.8.12** SQL (segurança): `select * from public.support_requests;` em outro tenant não vê os do primeiro.

### Exit Intent
- [ ] **10.8.13** UI (desktop): em Home ou Planos, após 5s, mover mouse para fora pelo topo → modal "Antes de sair…".
- [ ] **10.8.14** UI: clicar "Começar grátis" navega para `#/criar-conta`.
- [ ] **10.8.15** UI: clicar "Conhecer os planos" navega para `#/planos`.
- [ ] **10.8.16** UI: clicar "Agora não" fecha e não reabre por 24h (localStorage `emerald.exitIntent.suppressedUntil`).
- [ ] **10.8.17** Console: `sessionStorage.getItem('emerald.exitIntent.shown')` = `'1'` após exibição.
- [ ] **10.8.18** UI: recarregar na mesma sessão não reabre (sessionStorage).
- [ ] **10.8.19** UI (mobile): após 15s + scroll > 60% → modal aparece uma vez.
- [ ] **10.8.20** UI: exit intent NÃO aparece em `#/app/...`, `#/agendar/...`, `#/entrar`, `#/criar-conta`.
- [ ] **10.8.21** Console: `window.onbeforeunload` = `null` (não bloqueia saída).

---

## 10.9 Responsividade 🟠

Testar em pelo menos: 360px, 390px, 480px, 768px, 1024px, 1280px, 1440px.

- [ ] **10.9.1** Nav pública colapsa corretamente em mobile (Planos/Entrar).
- [ ] **10.9.2** Modais de cliente/importação/suporte cabem em 360px sem scroll horizontal.
- [ ] **10.9.3** Tabela de Clientes/Atendimentos tem scroll horizontal em mobile.
- [ ] **10.9.4** Cards de profissionais em grid 2 colunas (desktop) / 1 coluna (mobile).
- [ ] **10.9.5** Agenda: headerActions quebram em linha em 768px.
- [ ] **10.9.6** Modo Operacional: cards viram verticais em 640px; relógio permanece legível.
- [ ] **10.9.7** Banner de trial cabe em 360px (empilhado).
- [ ] **10.9.8** Card de aniversariantes cabe em 360px; botões quebram linha.
- [ ] **10.9.9** Sidebar colapsa em 1024px; mobile-nav aparece em 768px.
- [ ] **10.9.10** Toasts em mobile ficam acima da mobile-nav.

---

## 10.10 Segurança 🔴

- [ ] **10.10.1** Console: `localStorage.getItem('emerald.sb.url')` vazio (não persiste em produção).
- [ ] **10.10.2** Console (DevTools → Application → LocalStorage): token `sb-<ref>-auth-token` presente quando logado.
- [ ] **10.10.3** Código: `service_role` **não** aparece em `config.env.js` nem em nenhum JS público.
- [ ] **10.10.4** SQL: `select count(*) from public.profiles where tenant_id is null;` = 0 (todos vinculados).
- [ ] **10.10.5** SQL (RLS): com usuário A logado, `select * from public.clients;` retorna apenas clientes do tenant A.
- [ ] **10.10.6** SQL (RLS): com usuário B logado, idem para tenant B.
- [ ] **10.10.7** Console: chamar `sb.from('clients').select()` com sessão de A não vê dados de B.
- [ ] **10.10.8** Console: chamar `sb.rpc('get_availability', { tenant_slug: '<outro-slug>', ... })` funciona para público (é RPC anon).
- [ ] **10.10.9** Console (segurança): chamar `sb.rpc('batch_remove_entities', { p_entity: 'clients', p_ids: ['<id-de-outro-tenant>'] })` → 0 afetados (RLS + tenant filter).
- [ ] **10.10.10** SQL: `audit_logs` tem registros recentes com `user_id` populado.
- [ ] **10.10.11** SQL: `select column_name from information_schema.columns where table_name='clients' and column_name='phone_norm';` existe.
- [ ] **10.10.12** SQL: `select indexname from pg_indexes where indexname like '%phone_norm_unique%';` existe.
- [ ] **10.10.13** UI: perfil `professional` na RPC `get_operational_agenda` — testar se funciona ou retorna `FORBIDDEN` conforme esperado.
- [ ] **10.10.14** SQL (integridade): `select count(*) from public.bookings where starts_at > ends_at;` = 0.

---

## Sinais de que algo regrediu

Se algum item crítico falhar, verifique em ordem:

1. **404 em RPCs** → `notify pgrst, 'reload schema';` + aguardar 30s.
2. **401 em todas as tabelas** → chave `anon` legada no `config.env.js` ou sessão expirada (logout/login).
3. **403 em inserts do admin** → `trg_set_tenant_id` precisa existir; `current_tenant_id()` precisa retornar UUID.
4. **400 em comanda/order** → colunas `item_type`/`commission_pct`/`client_name`/`subtotal` etc. na 016/017/018.
5. **`sb.from(...).eq is not a function`** → ordem `.update().eq()` ou `.delete().eq()`.
6. **`Parameter 1 is not of type 'Node'`** → `dom.js` precisa aceitar number/boolean.
7. **Modo Operacional sem atualizar** → SW `emerald-v6`, Realtime não configurado no canal → polling 30s assume.
8. **Chamados não aparecem** → 024 aplicada; `support_requests` existe; RLS policies ativas.

---

**Fim do checklist.**