import { apiJson } from '@/lib/apiClient';

export const usersApi = {
  list() { return apiJson('/api/users'); },
  create(user) {
    return apiJson('/api/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(user) });
  },
  delete(id) { return apiJson('/api/users/' + id, { method: 'DELETE' }); },
};
