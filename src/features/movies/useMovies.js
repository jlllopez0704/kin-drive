import { useState, useEffect, useCallback, useRef } from 'react';
import { moviesApi } from './api';
import { isVideoFilename } from './utils';

export function useMovies({ onCountChange, visible = true } = {}) {
  const [currentFolder, setCurrentFolder] = useState('Movies');
  const [folders, setFolders] = useState([]);
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [activePlayerMovie, setActivePlayerMovie] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const searchTimerRef = useRef(null);

  const loadMovies = useCallback(async (targetFolder = currentFolder, searchQuery = search) => {
    setLoading(true);
    setError('');
    try {
      const data = await moviesApi.browse({
        folder: targetFolder,
        search: searchQuery,
      });
      const fileList = Array.isArray(data.files) ? data.files : [];
      const folderList = Array.isArray(data.folders) ? data.folders : [];

      // Filter video files
      const videoList = fileList.filter((f) => isVideoFilename(f.name));
      setMovies(videoList);
      setFolders(folderList);

      if (onCountChange && targetFolder === 'Movies') {
        onCountChange(videoList.length);
      }
    } catch (err) {
      setError(err.message || 'Failed to load movies.');
    } finally {
      setLoading(false);
    }
  }, [currentFolder, search, onCountChange]);

  useEffect(() => {
    let isMounted = true;
    if (!visible) return;

    const timer = setTimeout(() => {
      if (isMounted) {
        loadMovies(currentFolder, search);
      }
    }, 0);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [visible, currentFolder, search, loadMovies]);

  const handleSearchChange = (val) => {
    setSearch(val);
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }
    searchTimerRef.current = setTimeout(() => {
      loadMovies(currentFolder, val);
    }, 300);
  };

  const handleOpenFolder = (folder) => {
    if (!folder?.path) return;
    setCurrentFolder(folder.path);
    setSearch('');
    loadMovies(folder.path, '');
  };

  const handleNavigateFolder = (folderPath) => {
    const validPath = folderPath && (folderPath === 'Movies' || folderPath.startsWith('Movies/'))
      ? folderPath
      : 'Movies';
    setCurrentFolder(validPath);
    setSearch('');
    loadMovies(validPath, '');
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

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.type === 'folder') {
        await moviesApi.deleteFolder(deleteTarget.path);
      } else {
        await moviesApi.deleteMovie(deleteTarget.path);
      }
      setDeleteTarget(null);
      await loadMovies(currentFolder, search);
    } catch (err) {
      setError(err.message || 'Failed to delete item.');
    } finally {
      setDeleting(false);
    }
  };

  return {
    currentFolder,
    setCurrentFolder,
    folders,
    movies,
    loading,
    error,
    setError,
    search,
    handleSearchChange,
    loadMovies,
    handleOpenFolder,
    handleNavigateFolder,
    activePlayerMovie,
    setActivePlayerMovie,
    deleteTarget,
    setDeleteTarget,
    deleting,
    handleConfirmDelete,
    handlePlay,
  };
}
