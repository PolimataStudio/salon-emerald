# Salão Emerald — Sistema de Gestão para Salões de Beleza

Implementação real, executável e responsiva do **Salão Emerald**, primeiro produto da Emerald Suite, com núcleo compartilhado preparado para o futuro Barber Emerald.

## Stack

- HTML5 semântico, CSS3, JavaScript ES Modules (sem framework)
- Supabase (PostgreSQL + Auth + RLS + Realtime)
- PWA instalável

## O que está implementado

### Público
- Home comercial, planos, login, cadastro, recuperação de senha
- Termos/privacidade (marcadores normativos)
- Página pública de agendamento (`/#/agendar/{slug}`) com disponibilidade real via RPC

### Administrativo
- Autenticação (Supabase Auth; modo demo automático se não configurado)
- Onboarding em 5 etapas
- Painel com KPIs reais (sem dados fictícios em produção)
- Agenda diária com navegação e criação de agendamento
- CRUD de clientes, profissionais e serviços
- Estrutura de rotas para caixa, comissões, relatórios, configurações

### Backend (migrations)
- 7 migrations SQL versionadas com extensões, tabelas, índices, constraints
- Exclusion constraint para impedir sobreposição de reservas
- RLS habilitada em todas as tabelas de domínio
- RPCs `get_public_business`, `get_availability`, `create_public_booking`, `cancel_public_booking` com idempotência e tratamento de conflito

## Como executar

### 1. Sem Supabase (modo demo)
Abra `index.html` via servidor estático:
```bash
npx serve .
# ou: python3 -m http.server 8000