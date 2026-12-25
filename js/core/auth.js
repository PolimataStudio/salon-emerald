import { getSupabase } from './supabase.js';
import { createStore } from './store.js';

const store = createStore({ user: null, session: null, loading: true, profile: null });

export const authStore = store;

export async function initAuth() {
  const sb = getSupabase();
  const { data } = await sb.auth.getSession();
  store.set({ session: data?.session ?? null, user: data?.session?.user ?? null, loading: false });
  sb.auth.onAuthStateChange((_evt, session) => {
    store.set({ session, user: session?.user ?? null, loading: false });
  });
}

export async function signIn(email, password) {
  const sb = getSupabase();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signUp(email, password, name) {
  const sb = getSupabase();
  const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name } } });
  if (error) throw error;
  return data;
}

export async function signOut() {
  const sb = getSupabase();
  await sb.auth.signOut();
}

export async function recoverPassword(email) {
  const sb = getSupabase();
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/#/redefinir' });
  if (error) throw error;
}

export function requireAuth() {
  const s = store.get();
  if (s.loading) return null;
  if (!s.user) { location.hash = '#/entrar'; return null; }
  return s.user;
}