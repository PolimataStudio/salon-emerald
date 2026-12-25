export const isEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v || '');
export const isPhoneBR = v => /^\d{10,11}$/.test(String(v || '').replace(/\D/g, ''));
export const minLen = (v, n) => String(v || '').length >= n;
export const required = v => v !== null && v !== undefined && String(v).trim() !== '';
export const slugify = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);