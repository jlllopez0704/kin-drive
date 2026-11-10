import { apiJson, ensureAccessToken, getAccessToken } from '@/lib/apiClient';

export const moviesApi = {
  browse(search = '', page = 1, pageSize = 100) {
    const params = new URLSearchParams({
      folder: 'Movies',
      page: String(page),
      pageSize: String(pageSize),
      search,
      sizeOrder: 'recent',
    });
    return apiJson('/api/files/browse?' + params);
  },

  deleteMovie(path) {
    return apiJson('/api/files/item?path=' + encodeURIComponent(path), {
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

  uploadMovie({ file, onProgress, conflictAction = 'add' }) {
    return ensureAccessToken().then(() => {
      return new Promise((resolve, reject) => {
        const token = getAccessToken();

        const formData = new FormData();
        formData.append('folder', 'Movies');
        if (conflictAction) formData.append('conflictAction', conflictAction);
        formData.append('files', file);

        const xhr = new XMLHttpRequest();
        // Disable timeout to allow huge movie files to upload without time limits
        xhr.timeout = 0;
        let lastLoaded = 0;
        let lastTime = performance.now();

        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable && onProgress) {
            const now = performance.now();
            const timeDiff = (now - lastTime) / 1000;
            let currentSpeed = 0;
            if (timeDiff >= 0.25) {
              const bytesDiff = event.loaded - lastLoaded;
              currentSpeed = bytesDiff / timeDiff;
              lastLoaded = event.loaded;
              lastTime = now;
            }
            const percentage = Math.round((event.loaded / event.total) * 100);
            onProgress({
              loaded: event.loaded,
              total: event.total,
              percentage,
              speed: currentSpeed,
            });
          }
        };

        xhr.onload = () => {
          let data = {};
          try {
            data = JSON.parse(xhr.responseText);
          } catch {
            // non-json response
          }

          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(data);
          } else {
            reject(new Error(data.message || `Upload failed with status ${xhr.status}`));
          }
        };

        xhr.onerror = () => {
          reject(new Error('Network error during movie upload.'));
        };

        xhr.ontimeout = () => {
          reject(new Error('Movie upload timed out.'));
        };

        xhr.open('POST', '/api/files');
        if (token) {
          xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        }
        xhr.send(formData);
      });
    });
  },
};
