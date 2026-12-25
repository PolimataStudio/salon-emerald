// Roles and permission matrix from DATABASE_AND_SECURITY.md.
export const ROLES = ['owner','admin','manager','reception','professional','finance'];

const MATRIX = {
  dashboard:     ['owner','admin','manager','finance'],
  agenda:        ['owner','admin','manager','reception'],
  clients:       ['owner','admin','manager','reception','professional'],
  services:      ['owner','admin','manager'],
  professionals: ['owner','admin','manager'],
  orders:        ['owner','admin','manager','reception','professional'],
  cash:          ['owner','admin','manager','finance'],
  commissions:   ['owner','admin','manager','finance','professional'],
  reports:       ['owner','admin','manager','finance'],
  settings:      ['owner','admin'],
  users:         ['owner','admin'],
};

export function can(role, resource) {
  if (!role) return false;
  if (role === 'owner') return true;
  return (MATRIX[resource] || []).includes(role);
}

export function currentRole(state) {
  return state?.profile?.role || 'owner';
}