// js/config.env.js
// Configuração pública de runtime. Contém apenas dados públicos por design
// (URL do projeto Supabase + anon key, protegida por RLS).
// NUNCA inclua service_role ou qualquer segredo aqui.
window.__EMERALD_ENV__ = {
  SUPABASE_URL: "https://hzmbkomxvxrptagdssct.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_609R4hDx3HcOTGRvaT5CFw_IufHAwNn",
  PUBLIC_URL: "https://polimatastudio.github.io/salon-emerald/"
};