# TEST — EMERALD STUDIO (A–E)

**Objetivo:** validar o Emerald Studio de ponta a ponta antes do commit final.
**Como usar:** marque `[x]` conforme valida. `SQL` = rodar no Supabase SQL Editor. `UI` = verificar no navegador. `DevTools` = console/Aba Elements.
**Pré-requisitos:** Lotes A–E aplicados; `node --check` limpo nos arquivos alterados.

---

## Lote A — Arquitetura base (Supabase)

### Schema e buckets
- [ ] `SQL` `select id, public, file_size_limit from storage.buckets where id in ('tenant-logos','tenant-branding');`
  - `tenant-logos` → `public = true`, `2097152`
  - `tenant-branding` → `public = false`, `5242880`
- [ ] `SQL` `select policyname from pg_policies where schemaname='storage' and tablename='objects' and policyname like 'tenant_%';`
  - 7 policies esperadas (insert/update/delete em `tenant-logos`; select/insert/update/delete em `tenant-branding`)
- [ ] `SQL` `select conname from pg_constraint where conname='tenants_appearance_is_object';` → 1 linha.
- [ ] `SQL` `select proname from pg_proc where proname='get_public_tenant_branding';` → 1 linha.

### RPC pública de branding
- [ ] `SQL` `select public.get_public_tenant_branding('<seu-slug>');` → JSON com `display_name`, `primary_color`, `logo_url`.
- [ ] `SQL` `select public.get_public_tenant_branding('nao-existe');` → `{"error":"NOT_FOUND"}`.

---

## Lote B — Motor de temas

### Aplicação em runtime
- [ ] `UI` Abrir `#/app/dashboard` → `DevTools → Elements → <html>` tem `style="--tenant-primary: #286354; ..."`.
- [ ] `DevTools` `getComputedStyle(document.documentElement).getPropertyValue('--tenant-primary').trim()` → `#286354` (em tenant sem aparência salva).
- [ ] `UI` Navegar para `#/` (home) → as variáveis `--tenant-*` somem do `<html>`.
- [ ] `UI` Voltar para `#/app/dashboard` → variáveis reaplicadas.

### Fontes alternativas
- [ ] `UI` Trocar para "Emerald Alternativo" no Studio + Aplicar → título de página (Fraunces → Instrument Serif) e corpo (Plus Jakarta → Manrope) trocam.
- [ ] `DevTools` `<head>` passa a conter `<link data-tenant-fonts="true" ...>`.
- [ ] `UI` Voltar para "Emerald (padrão)" → `<link data-tenant-fonts>` removido.

### Persistência entre sessões
- [ ] `UI` Logout → tema removido (variáveis somem).
- [ ] `UI` Login novamente → tema reaplicado.

---

## Lote C — Interface do Studio

### Acesso e permissões
- [ ] `UI` Configurações → botão **Abrir Emerald Studio** aparece (owner/admin).
- [ ] `UI` Clicar → vai para `#/app/estudio`.
- [ ] `UI` Logar com perfil `manager`/`reception`/`professional` → tentar abrir `#/app/estudio` → redireciona para `#/app/configuracoes` com toast "Apenas administradores…".

### Editor + prévia
- [ ] `UI` Layout: painel de edição à esquerda, preview sticky à direita, barra de ações na base.
- [ ] `UI` Clicar em "Blush Elegance" → preview repinta (botão, topbar, badge).
- [ ] `UI` Alterar cor primária pelo seletor → preview do botão atualiza imediatamente.
- [ ] `UI` Alterar texto hexadecimal → preview atualiza; valor inválido reverte no blur.
- [ ] `UI` Trocar tipografia → preview do título "Bem-vindo de volta" muda de fonte.
- [ ] `UI` Escolher textura em **Títulos** → gradiente aplicado via `background-clip: text`.
- [ ] `UI` Escolher textura em **Fundo** → padrão visual no stage.
- [ ] `UI` Barra de ações: ao alterar algo → "Alterações não aplicadas" + botões habilitados.

### Ciclo de vida
- [ ] `UI` **Aplicar** → toast "Aparência aplicada."; preview e interface real repintam; botão desabilita.
- [ ] `UI` Alterar e **Descartar** → preview e interface voltam ao estado salvo.
- [ ] `UI` **Restaurar padrão** → modal de confirmação; confirmar remove `appearance` do DB; interface volta a esmeralda.
- [ ] `UI` Recarregar `Ctrl+Shift+R` → tema persistido continua aplicado.
- [ ] `DevTools` Console limpo (sem erros).

---

## Lote D — Identidade da marca

### Upload de logo
- [ ] `UI` Seção **Identidade** no topo do Studio → 3 uploaders (logomarca principal, símbolo, versão clara).
- [ ] `UI` Upload de PNG ≤ 2 MB → preview mostra a imagem; barra marca "Alterações não aplicadas".
- [ ] `UI` Clicar **Substituir** → novo upload; preview troca.
- [ ] `UI` Clicar **Remover** → remove do DB e preview.
- [ ] `UI` **Aplicar** → sidebar da próxima tela mostra o logo enviado no topo.
- [ ] `DevTools` Upload de 5 MB → toast "Arquivo muito grande. Máximo 2 MB."
- [ ] `DevTools` Upload de `.gif` → toast "Formato inválido. Use PNG, WebP ou JPEG."

### Nome de exibição
- [ ] `UI` Digitar "Studio Aurora" → `topbarUrl` da preview muda para `studio-aurora.emerald.app`.
- [ ] `UI` Aplicar → sidebar exibe "Studio Aurora" no `<strong>` do brand.
- [ ] `UI` Deixar vazio → sidebar usa o nome do salão (do tenant).

### Fallback de logo
- [ ] `UI` Sem logo próprio → sidebar exibe o logo ES (produto).
- [ ] `DevTools` Apagar o arquivo do bucket e recarregar → sidebar cai no logo ES sem erro.
- [ ] `UI` Logout/login → branding reaplicado.

### Link público
- [ ] `UI` Abrir `#/agendar/<slug>` em aba anônima.
- [ ] `UI` Hero exibe logo do tenant (44×44) + nome do `display_name`.
- [ ] `UI` Botão "Confirmar agendamento" usa a cor primária do tema (não esmeralda padrão, se mudou).
- [ ] `UI` Progresso, slots, escolhas permanecem tema produto (não alteram).

---

## Lote E — Tela Operacional

### Editor no Studio
- [ ] `UI` Nova seção **Tela Operacional** no final do Studio.
- [ ] `UI` Escolher "Textura" → abre seletor de 4 texturas; preview mini-operacional atualiza.
- [ ] `UI` Escolher "Imagem própria" → uploader; enviar PNG/WebP/JPEG ≤ 4 MB.
- [ ] `UI` Ajustar slider **Escurecimento** → preview mini-operacional acompanha.
- [ ] `UI` Marcar **Mostrar marca-d'água** → uploader + sliders (opacidade, tamanho, posição) aparecem.
- [ ] `UI` Enviar imagem de marca-d'água → preview exibe no canto escolhido com opacidade correta.
- [ ] `UI` Trocar posição para "Centralizado" → watermark migra para o centro.
- [ ] `UI` Trocar tamanho para "Grande" → watermark cresce proporcionalmente.

### Aplicação e exibição
- [ ] `UI` **Aplicar** → toast.
- [ ] `UI` Abrir `#/app/operacional` → wallpaper + overlay + watermark visíveis.
- [ ] `UI` Recarregar `Ctrl+Shift+R` → configuração persiste.
- [ ] `UI` Em `#/app/operacional` sem watermark → só wallpaper + overlay.
- [ ] `UI` Em `#/app/operacional` com "Esmeralda sólido" → fallback ao gradiente original.
- [ ] `UI` Sem wallpaper salvo (`type:'solid'`) → gradiente esmeralda original (idêntico a antes do Studio).
- [ ] `DevTools` Signed URLs (`_signedUrl`) são `.../storage/v1/object/sign/tenant-branding/...` e expiram em ~1h.
- [ ] `DevTools` Apagar arquivo do bucket `tenant-branding` e recarregar → `loadOperationalConfig` retorna sem URL; operacional renderiza sem wallpaper (fallback). Sem erro no console.
- [ ] `UI` Aba anônima em `#/app/operacional` → redirect login (requireAuth). Bucket privado não vaza.

### Responsividade
- [ ] `UI` Operational em 360px (mobile) → colunas empilham; watermark não cobre conteúdo.
- [ ] `UI` Operational em 1024px (tablet) → 2 colunas; clock e título legíveis.
- [ ] `UI` Operational em 1920px (TV) → 4 colunas se houver 4 buckets ativos.
- [ ] `UI` Fullscreen via botão "Tela cheia" funciona.

---

## Segurança multi-tenant (checklist final)

- [ ] `SQL` Tenant A salva tema, Tenant B salva outro. Ao logar como A: `select settings->'appearance' from tenants;` → vê só o de A.
- [ ] `DevTools` Com tenant A logado, tentar `sb.from('tenants').update(...).eq('id','<id-do-B>')` → 0 rows (RLS).
- [ ] `DevTools` Com tenant A logado, tentar `sb.storage.from('tenant-logos').upload('tenant-B/logo/x.png', ...)` → 403 (RLS de pasta).
- [ ] `DevTools` Com tenant A logado, tentar `sb.storage.from('tenant-branding').download('tenant-B/wallpapers/x.webp')` → erro (RLS).
- [ ] `UI` Logout de A, login em B → interface muda para o tema e branding de B.
- [ ] `UI` Voltar a A → tema e branding de A reaplicados.

---

## Performance

- [ ] `DevTools` Abrir `#/app/dashboard` com tema salvo → 1 fetch de `tenants` (não múltiplos) no Network.
- [ ] `DevTools` Navegar entre rotas admin → `theme-engine` não refaz fetch (só na 1ª entrada e ao trocar user).
- [ ] `DevTools` Trocar de rota pública → sem fetch de `tenants`.
- [ ] `UI` App continua responsivo em mobile 4G simulado (DevTools → Network → Fast 3G).

---

## Limitações conhecidas (documentar no relatório)

- Sem validação automática de contraste WCAG (combinação inválida é responsabilidade do usuário; preview mostra o resultado).
- Sem upload de SVG (por segurança; aceita só PNG/WebP/JPEG).
- Sem "modo escuro" separado — o tema `Midnight Luxury` é um preset com paleta escura, não um toggle global.
- Watermark usa signed URL (expira em 1h); re-render é necessário após esse período se o usuário deixar a aba aberta mais de 1h sem recarregar.
- Sem preview em iframe (a prévia é um mini-mockup re-renderizado).
- Link público (`#/agendar/:slug`) usa `logoUrl` (não `logoDarkUrl`) no hero — melhoria futura.