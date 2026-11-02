export function formatFileSize(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

export function formatMovieTitle(filename = '') {
  if (!filename) return 'Untitled Movie';
  // Strip extension
  const lastDot = filename.lastIndexOf('.');
  const baseName = lastDot > 0 ? filename.slice(0, lastDot) : filename;
  // Replace underscores or dots with spaces
  return baseName.replace(/[_.]/g, ' ').trim();
}

export function getMovieExtension(filename = '') {
  const parts = filename.split('.');
  if (parts.length > 1) {
    return parts.pop().toUpperCase();
  }
  return 'VIDEO';
}

export function isVideoFilename(filename = '') {
  const ext = filename.split('.').pop()?.toLowerCase();
  return ['mp4', 'mkv', 'avi', 'mov', 'webm', 'm4v', 'mpeg', 'mpg'].includes(ext);
}
