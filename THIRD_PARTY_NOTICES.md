# THIRD-PARTY NOTICES — Emerald Salon

Este documento registra bibliotecas, fontes, ícones e recursos externos utilizados
no Emerald Salon, com suas licenças e origens. Atualizado em 30/12/2026.

---

## Fontes (Google Fonts)

Carregadas via `<link>` no `index.html` (par padrão) ou dinamicamente pelo
`theme-engine.js` (par alternativo).

| Família | Licença | Uso | Origem |
|---|---|---|---|
| **Plus Jakarta Sans** | SIL Open Font License 1.1 | Tipografia primária (UI) | Google Fonts · Tokotype |
| **Fraunces** | SIL Open Font License 1.1 | Display / títulos | Google Fonts · Undercase Type |
| **Manrope** | SIL Open Font License 1.1 | Alternativa (UI) — opt-in | Google Fonts · Mikhail Sharanda |
| **Instrument Serif** | SIL Open Font License 1.1 | Alternativa (display) — opt-in | Google Fonts · Rodrigo Fuenzalida |

Todas as licenças SIL OFL permitem uso comercial e self-hosting, com atribuição
opcional. Nenhuma modificação nas fontes foi feita.

---

## Ícones

- Ícones SVG inline do shell administrativo (`js/pages/admin/_shell.js`) e das páginas
  públicas: **desenhados para o projeto**, estilo inspirado em [Lucide](https://lucide.dev)
  (ISC License) mas sem dependência direta da biblioteca.
- Não há pacote de ícones instalado nem CDN em runtime.
- Ícones de emojis (ex.: `🎂`, `📅`) são glifos Unicode fornecidos pelo sistema
  operacional do usuário — nenhuma licença aplicável.

---

## Texturas e padrões

- Todas as texturas do **Emerald Studio** (`assets/textures/manifest.json` +
  `css/textures.css`) são **originais do projeto**, implementadas como
  `linear-gradient`, `radial-gradient` e `SVG inline` (via `data:image/svg+xml`).
- Nenhuma imagem externa (`.webp`, `.png`, `.jpg`) foi incluída para texturas.
- Wallpapers e marcas-d'água enviados por tenants são armazenados no bucket privado
  `tenant-branding` e pertencem ao próprio estabelecimento.

---

## Bibliotecas JavaScript

### Em uso em runtime

- **@supabase/supabase-js@2.45.4** — MIT — carregado via `https://esm.sh/@supabase/supabase-js@2.45.4`
  em `js/core/supabase.js`. Usado para Auth, Postgres (via PostgREST), Storage e Realtime.
- **PayPal JS SDK** — carregado dinamicamente em `js/pages/public/checkout.js`
  (`https://www.paypal.com/sdk/js`). Termos de uso do PayPal aplicam-se.

### Em uso potencial (verificar se aplicado)

- **Chart.js 4.4.0** — MIT — carregado via `https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js`
  em `js/pages/admin/reports.js` (lazy-load via `loadChartLib()`).
  Se `reports.js` não tiver o `loadChartLib()` no arquivo em produção, esse item
  deve ser removido daqui.

---

## Recursos visuais

- **Logo ES (monograma + assinatura)** — original do projeto (`assets/logo/salon-emerald.svg`,
  `assets/logo/emerald-salon-lockup.svg`). Criado para uso exclusivo do Emerald Salon.
- **Fotografias** (hero da home e booking público) — **Unsplash** (https://unsplash.com).
  Licença: Unsplash License (uso comercial permitido, sem necessidade de atribuição).
  URLs usadas:
  - `photo-1560066984-138dadb4c035` (hero da home)
  - `photo-1521590832167-7bcbfaa6381f` (seção "Sua agenda está pronta")
  - `photo-1600948836101-f9ffda59d250` (hero do booking público)
  Registro completo em `ASSET_CREDITS.md`.
- **Grão sutil do wallpaper** — SVG `feTurbulence` inline (original).

---

## Infraestrutura

- **Supabase** — https://supabase.com — termos de serviço do provedor aplicam-se.
- **GitHub Pages** — https://pages.github.com — hospedagem estática do frontend.
- **Static Forms** — https://staticforms.dev — notificações por e-mail (chamados de suporte).

---

## Como atualizar este documento

Sempre que uma nova biblioteca, fonte, ícone ou imagem externa for adicionada:

1. Identificar a licença real (não presumir "gratuito = livre").
2. Registrar aqui nome, versão, licença, uso e origem.
3. Se a licença exigir atribuição visível (ex.: CC-BY), incluir o crédito
   também no rodapé ou em `ASSET_CREDITS.md`.
4. Nunca introduzir biblioteca cuja licença seja incompatível com uso comercial
   ou com a distribuição do produto.