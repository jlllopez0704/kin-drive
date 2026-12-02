import { apiFetch, apiJson } from '@/lib/apiClient';

export const directoriesApi = {
  browse(folder, page = 1, search = '', format = '', sizeOrder = 'recent', pageSize = 10) {
    const params = new URLSearchParams({ folder, page: String(page), pageSize: String(pageSize), search, format, sizeOrder });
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
  renameFile(path, name) {
    return apiJson('/api/files/item', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path, name }) });
  },
  renameFolder(folder, name) {
    return apiJson('/api/files/folders', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ folder, name }) });
  },
  getFolders() {
    return apiJson('/api/files/folders');
  },
  moveFiles(paths, destination) {
    return apiJson('/api/files/move', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paths, destination }),
    });
  },
  deleteFolder(path) { return apiJson('/api/files/folders?path=' + encodeURIComponent(path), { method: 'DELETE' }); },
  deleteFile(path) { return apiJson('/api/files/item?path=' + encodeURIComponent(path), { method: 'DELETE' }); },
  downloadTicket(path, pin) {
    return apiJson('/api/files/download-ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path, pin })
    });
  },
  lockItem(path, type, pin) {
    return apiJson('/api/files/lock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path, type, pin }),
    });
  },
  verifyPin(path, pin) {
    return apiJson('/api/files/verify-pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path, pin }),
    });
  },
  unlockItem(path, pin) {
    return apiJson('/api/files/unlock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path, pin }),
    });
  },
  getStorageInfo() {
    return apiJson('/api/files/storage-info');
  },
  async downloadAsZip(paths) {
    const response = await apiFetch('/api/files/download-zip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paths }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.message || 'Failed to download ZIP.');
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'kindrive-files.zip';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
  async downloadFolderZip(folderPath, folderName, pin) {
    const response = await apiFetch('/api/files/download-folder-zip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ folder: folderPath, pin }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.message || 'Failed to download folder as ZIP.');
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${folderName || 'folder'}.zip`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
  getShareInfo(path) {
    return apiJson('/api/files/share-info?path=' + encodeURIComponent(path));
  },
  shareItem(path, type, shareWith, permission = 'view') {
    return apiJson('/api/files/share', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path, type, shareWith, permission }),
    });
  },
  removeShare(path, options = {}) {
    return apiJson('/api/files/share', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path, ...options }),
    });
  },
  getShared(folder = '', filter = 'all', search = '') {
    const params = new URLSearchParams();
    if (folder) params.set('folder', folder);
    if (filter) params.set('filter', filter);
    if (search) params.set('search', search);
    return apiJson('/api/files/shared?' + params.toString());
  },
};
