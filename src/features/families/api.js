import { apiJson } from '@/lib/apiClient';

export const familiesApi = {
  list() { return apiJson('/api/family-members'); },
  create(member) {
    return apiJson('/api/family-members', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(member) });
  },
  update(id, member) {
    return apiJson('/api/family-members/' + id, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(member) });
  },
  updateAccount(id, account) {
    return apiJson('/api/family-members/' + id + '/account', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(account) });
  },
  resetPassword(id) { return apiJson('/api/family-members/' + id + '/account/reset-password', { method: 'PUT' }); },
  delete(id) { return apiJson('/api/family-members/' + id, { method: 'DELETE' }); },
};
