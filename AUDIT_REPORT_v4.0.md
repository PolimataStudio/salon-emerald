# RELATÓRIO TÉCNICO CONSOLIDADO — EMERALD SALON
## Documento de Transferência de Contexto entre Sessões — Versão 4.0

**Data:** 30/12/2026
**Produto:** Emerald Salon (Emerald Suite)
**Repositório:** https://github.com/PolimataStudio/salon-emerald
**Deploy:** https://polimatastudio.github.io/salon-emerald/
**Backend:** https://hzmbkomxvxrptagdssct.supabase.co
**Status geral:** MVP maduro em produção real. Emerald Studio implementado
(temas, cores, tipografia, texturas, upload de logo, personalização da
Tela Operacional com wallpaper e marca-d'água).

---

## 1. DELTA EM RELAÇÃO À v3.0

Este relatório **substitui** as seções 2 a 6 do `AUDIT_REPORT_v3.0.md` no que
diz respeito a: Design System, banco de dados, Storage e novos módulos.
O restante (identidade, stack, rotas, fluxos de negócio, testes, backlog)
permanece válido.

### 1.1 O que foi adicionado após a v3.0

- **Emerald Studio** — sistema de personalização visual por tenant.
- **Design System v2** — Emerald Beauty Technology (paleta, tipografia, tokens,
  gold layer, wallpaper global, glass seletivo, efeito esmeralda).
- **Logo vetorial** — monograma ES + lockup (assets/logo/).
- **Rebranding** — "Salão Emerald" → "Emerald Salon" nas strings públicas.
- **Bucket `tenant-logos`** (público) e **`tenant-branding`** (privado).
- **Tabela/colunas** — `tenants.settings.appearance` (JSONB) + check constraint.
- **RPC pública** — `get_public_tenant_branding(slug)`.
- **Theme engine** — `js/core/theme-engine.js`.
- **Theme service** — `js/services/appearance.js`.
- **Branding upload** — `js/services/branding-upload.js`.
- **Studio UI** — `js/pages/admin/studio.js` + rota `#/app/estudio`.
- **Tela Operacional** — wallpaper + overlay + marca-d'água + preview no Studio.
- **Link público** — logo + nome + cor primária no botão "Confirmar agendamento".

### 1.2 O que NÃO mudou

- Arquitetura JS nativo + Supabase + GitHub Pages (ADR-003/004 preservados).
- Fluxos de negócio: trial 72h, limites 1 pro / 5 clientes, agendamento público
  multi-serviço, comissões, caixa, relatórios, WhatsApp, notificações.
- Integração PayPal (webhooks, verify-subscription, 12 planos).
- RLS multi-tenant (tabelas de domínio).
- Modo Operacional (regras de privacidade — sem valores/preços/comissões).
- Rotas públicas e administrativas existentes.

---

## 2. ARQUITETURA DO EMERALD STUDIO

### 2.1 Visão em 1 parágrafo

Cada tenant pode personalizar a aparência das rotas `#/app/*` e (parcialmente)
do link público. As configurações vivem em `tenants.settings.appearance` (JSONB).
Um `theme-engine` escuta `authStore` + `hashchange` e injeta variáveis
`--tenant-*` no `documentElement` **apenas** em rotas administrativas. Ao sair
delas ou fazer logout, as variáveis são removidas e a interface volta ao tema
padrão Emerald. Uploads de logo vão para o bucket público `tenant-logos`
(URL direta); uploads de wallpaper e marca-d'água vão para o bucket privado
`tenant-branding` (signed URL de 1h renovada a cada render).

### 2.2 Fluxo

1. Login → `authStore` atualiza → `theme-engine.syncWithRoute()` detecta rota admin.
2. `theme-engine` busca `tenants.settings.appearance` do owner do usuário.
3. `theme-engine.applyAppearance(appearance)` → injeta `--tenant-primary`,
   `--tenant-secondary`, `--tenant-accent`, `--tenant-background`, `--tenant-surface`,
   `--tenant-text`, `--tenant-border`, além de `--font-sans` / `--font-display`.
   Carrega `<link data-tenant-fonts>` se o par tipográfico for alternativo.
4. Como `tokens.css` agora **alias** `--emerald*`, `--sage`, `--champagne`,
   `--warm-ivory` etc. para `--tenant-*`, os componentes repintam sozinhos.
5. Ao navegar para rota pública (`#/`, `#/planos`, `#/checkout`, `#/agendar/*`) →
   `clearAppearance()` remove as variáveis → tema produto prevalece.
6. Ao editar e clicar **Aplicar** no Studio → `saveAppearance(tenantId, draft)`
   valida + grava + chama `applyAppearanceNow` → atualização imediata.

### 2.3 Rotas

- `#/app/estudio` (nova) — Emerald Studio. Role: `owner` ou `admin`.
  Outras roles → toast + redirect para `#/app/configuracoes`.
- Configurações (`#/app/configuracoes`) ganhou botão **Abrir Emerald Studio**
  no header (só visível para quem pode salvar).

### 2.4 Estrutura JSONB de `appearance`

```json
{
  "preset": "emerald-original",
  "colors": {
    "primary":    "#286354",
    "secondary":  "#A9BDAF",
    "accent":     "#C9AE8B",
    "background": "#F8F5F0",
    "surface":    "#FFFFFF",
    "text":       "#333632",
    "border":     "#E6DFD5"
  },
  "typography": { "sans": "plus-jakarta-sans", "display": "fraunces" },
  "textures": {
    "headings":   { "id": "champagne-metallic", "opacity": 0.85 },
    "buttons":    { "id": "emerald-satin", "opacity": 0.35 },
    "surfaces":   { "id": "soft-linen", "opacity": 0.5 },
    "background": { "id": "botanical-pattern", "opacity": 0.45 }
  },
  "branding": {
    "displayName": "Studio Aurora",
    "logoUrl":     "https://.../tenant-logos/<tenant>/logo/logo-abc.png",
    "symbolUrl":   null,
    "logoDarkUrl": null
  },
  "operational": {
    "background": {
      "type": "solid|texture|abstract|custom",
      "url": "https://...",
      "textureId": "botanical-pattern",
      "overlay": 0.35
    },
    "watermark": {
      "enabled": false,
      "url": null,
      "opacity": 0.05,
      "size": "sm|md|lg",
      "position": "top-left|top-right|bottom-left|bottom-right|center"
    }
  }
}