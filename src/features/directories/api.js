import { apiFetch, apiJson } from '@/lib/apiClient';

export const directoriesApi = {
  browse(folder, page = 1, search = '', format = '', sizeOrder = 'recent') {
    const params = new URLSearchParams({ folder, page: String(page), pageSize: '50', search, format, sizeOrder });
    return apiJson('/api/files/browse?' + params);
  },
  createFolder(name, parent) {
    return apiJson('/api/files/folders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, parent }) });
  },
  createNote(formData) { return apiJson('/api/files', { method: 'POST', body: formData }); },
  readText(url) { return apiFetch(url); },
  updateText(path, content) {
    return apiJson('/api/files/item', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path, content }) });
  },
  renameFolder(folder, name) {
    return apiJson('/api/files/folders', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ folder, name }) });
  },
  deleteFolder(path) { return apiJson('/api/files/folders?path=' + encodeURIComponent(path), { method: 'DELETE' }); },
  deleteFile(path) { return apiJson('/api/files/item?path=' + encodeURIComponent(path), { method: 'DELETE' }); },
  downloadTicket(path) {
    return apiJson('/api/files/download-ticket', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path }) });
  },
};
