import { useState, useEffect, useCallback, useRef } from 'react';
import { moviesApi } from './api';
import { isVideoFilename } from './utils';

export function useMovies({ onCountChange } = {}) {
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);

  const [activePlayerMovie, setActivePlayerMovie] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const searchTimerRef = useRef(null);

  const loadMovies = useCallback(async (searchQuery = search) => {
    setLoading(true);
    setError('');
    try {
      const data = await moviesApi.browse(searchQuery);
      const fileList = Array.isArray(data.files) ? data.files : [];
      // Filter video files
      const videoList = fileList.filter((f) => isVideoFilename(f.name));
      setMovies(videoList);
      if (onCountChange) {
        onCountChange(videoList.length);
      }
    } catch (err) {
      setError(err.message || 'Failed to load movies.');
    } finally {
      setLoading(false);
    }
  }, [search, onCountChange]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadMovies();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadMovies]);

  const handleSearchChange = (val) => {
    setSearch(val);
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }
    searchTimerRef.current = setTimeout(() => {
      loadMovies(val);
    }, 300);
  };

  const handlePlay = async (movie) => {
    try {
      const ticket = await moviesApi.getDownloadTicket(movie.path);
      if (ticket?.url) {
        const streamUrl = `${ticket.url}${ticket.url.includes('?') ? '&' : '?'}inline=true`;
        setActivePlayerMovie({ ...movie, streamUrl });
      }
    } catch (err) {
      setError(err.message || 'Failed to stream movie.');
    }
  };

  const handleUpload = async (file) => {
    if (!file) return;
    setUploading(true);
    setUploadProgress({ percentage: 0, loaded: 0, total: file.size, speed: 0 });
    try {
      await moviesApi.uploadMovie({
        file,
        onProgress: (p) => setUploadProgress(p),
      });
      setUploadModalOpen(false);
      await loadMovies();
    } catch (err) {
      setError(err.message || 'Upload failed.');
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await moviesApi.deleteMovie(deleteTarget.path);
      setDeleteTarget(null);
      await loadMovies();
    } catch (err) {
      setError(err.message || 'Failed to delete movie.');
    } finally {
      setDeleting(false);
    }
  };

  return {
    movies,
    loading,
    error,
    setError,
    search,
    handleSearchChange,
    loadMovies,
    uploadModalOpen,
    setUploadModalOpen,
    uploading,
    uploadProgress,
    handleUpload,
    activePlayerMovie,
    setActivePlayerMovie,
    deleteTarget,
    setDeleteTarget,
    deleting,
    handleConfirmDelete,
    handlePlay,
  };
}
