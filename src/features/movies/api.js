import { apiJson } from '@/lib/apiClient';

export const moviesApi = {
  browse(folderOrOptions = 'Movies', search = '', page = 1, pageSize = 100) {
    let folder = 'Movies';
    let searchQuery = search;
    let pageNum = page;
    let size = pageSize;

    if (typeof folderOrOptions === 'object' && folderOrOptions !== null) {
      folder = folderOrOptions.folder || 'Movies';
      searchQuery = folderOrOptions.search || '';
      pageNum = folderOrOptions.page || 1;
      size = folderOrOptions.pageSize || 100;
    } else if (typeof folderOrOptions === 'string') {
      if (folderOrOptions === 'Movies' || folderOrOptions.startsWith('Movies/')) {
        folder = folderOrOptions;
      } else if (!search) {
        searchQuery = folderOrOptions;
        folder = 'Movies';
      } else {
        folder = folderOrOptions;
      }
    }

    const params = new URLSearchParams({
      folder,
      page: String(pageNum),
      pageSize: String(size),
      search: searchQuery,
      sizeOrder: 'recent',
    });
    return apiJson('/api/files/browse?' + params);
  },

  deleteMovie(path) {
    return apiJson('/api/files/item?path=' + encodeURIComponent(path), {
      method: 'DELETE',
    });
  },

  deleteFolder(path) {
    return apiJson('/api/files/folders?path=' + encodeURIComponent(path), {
      method: 'DELETE',
    });
  },

  getDownloadTicket(path, pin = null) {
    return apiJson('/api/files/download-ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path, pin }),
    });
  },
};
