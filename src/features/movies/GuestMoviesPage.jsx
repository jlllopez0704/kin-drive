import { useState, useEffect, useMemo } from 'react';
import { Search, Play, Film, Eye, EyeOff, Clapperboard, LogOut } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { MoviePlayerModal } from './MoviePlayerModal';
import { formatFileSize, formatMovieTitle, getMovieExtension } from './utils';
import homepageImage from '@/assets/homepage.jpg.jpg';
import './movies.css';

const GUEST_STORAGE_KEY = 'kindrive_guest_token';
const CUSTOM_BACKGROUND_KEY = 'kindrive_custom_background';

export default function GuestMoviesPage() {
  const [accessCode, setAccessCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [token, setToken] = useState(() => sessionStorage.getItem(GUEST_STORAGE_KEY) || '');
  const [customBackground, setCustomBackground] = useState(() => localStorage.getItem(CUSTOM_BACKGROUND_KEY) || null);
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(() => Boolean(sessionStorage.getItem(GUEST_STORAGE_KEY)));
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const [movies, setMovies] = useState([]);
  const [folders, setFolders] = useState([]);
  const [currentFolder, setCurrentFolder] = useState('Movies');
  const [search, setSearch] = useState('');
  const [activePlayerMovie, setActivePlayerMovie] = useState(null);

  useEffect(() => {
    const syncBackground = (e) => {
      if (e.key === CUSTOM_BACKGROUND_KEY || e.key === null) {
        setCustomBackground(localStorage.getItem(CUSTOM_BACKGROUND_KEY) || null);
      }
    };
    window.addEventListener('storage', syncBackground);
    return () => window.removeEventListener('storage', syncBackground);
  }, []);

  // Check existing token on mount
  useEffect(() => {
    if (!token) return;

    let isMounted = true;

    fetch(`/api/guest/movies?folder=${encodeURIComponent(currentFolder)}&search=${encodeURIComponent(search)}`, {
      headers: { 'x-guest-token': token },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Session expired');
        return res.json();
      })
      .then((data) => {
        if (isMounted) {
          setMovies(data.movies || []);
          setFolders(data.folders || []);
          setAuthorized(true);
        }
      })
      .catch(() => {
        if (isMounted) {
          sessionStorage.removeItem(GUEST_STORAGE_KEY);
          setToken('');
          setAuthorized(false);
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [token, currentFolder, search]);

  // Handle code submission (1 input field)
  const handleVerify = async (e) => {
    e.preventDefault();
    if (!accessCode.trim()) return;

    setVerifying(true);
    setError('');

    try {
      const res = await fetch('/api/guest/movies/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: accessCode.trim() }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Incorrect guest access code.');
      }

      sessionStorage.setItem(GUEST_STORAGE_KEY, data.token);
      setToken(data.token);
      setAuthorized(true);
      setAccessCode('');

      // Fetch movies with new token
      setLoading(true);
      const moviesRes = await fetch(`/api/guest/movies?folder=${encodeURIComponent(currentFolder)}&search=${encodeURIComponent(search)}`, {
        headers: { 'x-guest-token': data.token },
      });
      const moviesData = await moviesRes.json().catch(() => ({}));
      if (moviesRes.ok) {
        setMovies(moviesData.movies || []);
        setFolders(moviesData.folders || []);
      }
    } catch (err) {
      setError(err.message || 'Incorrect guest access code.');
    } finally {
      setVerifying(false);
      setLoading(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem(GUEST_STORAGE_KEY);
    setToken('');
    setAuthorized(false);
    setMovies([]);
    setFolders([]);
    setCurrentFolder('Movies');
    setSearch('');
    setError('');
  };

  const handlePlayMovie = async (movie) => {
    try {
      const res = await fetch('/api/guest/movies/ticket', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-guest-token': token,
        },
        body: JSON.stringify({ path: movie.path }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Failed to start video stream.');
      }

      setActivePlayerMovie({
        ...movie,
        streamUrl: data.url,
      });
    } catch (err) {
      alert(err.message || 'Could not stream this movie.');
    }
  };

  const filteredMovies = useMemo(() => movies, [movies]);

  const openFolder = (folder) => {
    setCurrentFolder(folder);
  };

  const activeBackground = customBackground || homepageImage;

  // View 1: Locked Code Entry Page
  if (!authorized) {
    return (
      <main className="guest-portal-root">
        <div
          className="guest-portal-backdrop"
          style={{ backgroundImage: `linear-gradient(rgba(15, 23, 42, 0.5), rgba(15, 23, 42, 0.5)), url(${activeBackground})` }}
          aria-hidden="true"
        />
        <div className="guest-lock-card">
          <div className="guest-brand-badge">
            <img
              src={`${import.meta.env.BASE_URL}kindrive-icon.png`}
              alt="KinDrive"
              className="guest-brand-icon"
            />
            <span className="guest-badge-text">KINDRIVE CINEMA</span>
          </div>

          <div className="guest-lock-icon-wrap">
            <Film className="size-8 text-blue-600" />
          </div>

          <h1 className="guest-lock-title">Guest Movies</h1>
          <p className="guest-lock-subtitle">
            Enter the guest access code to watch shared family movies.
          </p>

          <form onSubmit={handleVerify} className="guest-code-form">
            <div className="guest-input-wrap">
              <Input
                id="guest-access-code"
                type={showCode ? 'text' : 'password'}
                placeholder="Enter guest access code"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value)}
                required
                autoFocus
                className="guest-code-input"
                aria-label="Guest access code"
              />
              <button
                type="button"
                className="guest-visibility-toggle"
                onClick={() => setShowCode(!showCode)}
                aria-label={showCode ? 'Hide access code' : 'Show access code'}
              >
                {showCode ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {error && (
              <div className="guest-error-alert" role="alert">
                {error}
              </div>
            )}

            <Button
              type="submit"
              disabled={verifying || !accessCode.trim()}
              className="guest-submit-btn"
            >
              {verifying ? 'Verifying code…' : 'Unlock Cinema'}
            </Button>
          </form>

          <div className="guest-lock-footer">
            <span>KinDrive Secure Shared Media</span>
          </div>
        </div>
      </main>
    );
  }

  // View 2: Unlocked Guest Cinema Theater
  return (
    <div
      className="guest-cinema-root"
      style={{
        backgroundImage: `linear-gradient(rgba(11, 17, 32, 0.88), rgba(11, 17, 32, 0.94)), url(${activeBackground})`,
      }}
    >
      {/* Top Navbar */}
      <header className="guest-cinema-topbar">
        <div className="guest-cinema-topbar-inner">
          <div className="guest-cinema-brand">
            <img
              src={`${import.meta.env.BASE_URL}kindrive-icon.png`}
              alt="KinDrive"
              className="guest-cinema-logo"
            />
            <div>
              <div className="guest-cinema-title-row">
                <span className="guest-cinema-title">KinDrive Cinema</span>
                <span className="guest-pill-badge">GUEST ACCESS</span>
              </div>
              <p className="guest-cinema-tagline">Family Movies & Shared Vault</p>
            </div>
          </div>

          <div className="guest-cinema-actions">
            <div className="guest-search-box">
              <Search size={16} />
              <input
                type="text"
                placeholder="Search movies…"
                value={search}
              onChange={(e) => setSearch(e.target.value)}
                className="guest-search-input"
                aria-label="Search movies"
              />
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleLogout}
              className="guest-lock-exit-btn"
              title="Lock and exit guest view"
            >
              <LogOut size={15} />
              <span>Lock Vault</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="guest-cinema-content">
        <div className="guest-cinema-header-bar">
          <div className="guest-header-meta">
            <nav className="movies-breadcrumbs" aria-label="Guest movie folder navigation">
              {currentFolder === 'Movies' ? <span className="movies-breadcrumb-current"><Film size={16} /> Movies</span> : <>
                <button type="button" className="movies-breadcrumb-link" onClick={() => openFolder('Movies')}><Film size={15} /> Movies</button>
                {currentFolder.slice('Movies/'.length).split('/').map((segment, idx, arr) => {
                  const target = `Movies/${arr.slice(0, idx + 1).join('/')}`;
                  return <span key={target} className="movies-breadcrumb-item"><span className="movies-breadcrumb-separator">/</span>{idx === arr.length - 1 ? <span className="movies-breadcrumb-current">{segment}</span> : <button type="button" className="movies-breadcrumb-link" onClick={() => openFolder(target)}>{segment}</button>}</span>;
                })}
              </>}
            </nav>
            <span className="guest-count-pill">
              {movies.length} {movies.length === 1 ? 'movie' : 'movies'} available
            </span>
          </div>
        </div>

        {loading ? (
          <div className="guest-loading-box">
            <Film className="size-8 animate-pulse text-blue-500" />
            <p>Loading movies from vault…</p>
          </div>
        ) : folders.length === 0 && filteredMovies.length === 0 ? (
          <div className="movies-empty">
            <div className="movies-empty-icon">🍿</div>
            <h3>{search ? 'No matching movies found' : 'No movies in vault'}</h3>
            <p>
              {search
                ? `No movies matched "${search}". Try searching for another title.`
                : 'No movies are currently shared in this vault. Check back later!'}
            </p>
          </div>
        ) : (
          <>
          {folders.length > 0 && <section className="movies-folders-section"><h3 className="movies-section-title">📁 Folders ({folders.length})</h3><div className="movies-folder-grid">{folders.map((folder) => <button key={folder.path} type="button" className="movies-folder-card" onClick={() => openFolder(folder.path)}><span className="movies-folder-icon">📁</span><span className="movies-folder-name">{folder.name}</span></button>)}</div></section>}
          {filteredMovies.length > 0 && <>
          {folders.length > 0 && <h3 className="movies-section-title"><Film size={17} /> Movies ({filteredMovies.length})</h3>}
          <div className="movies-grid">
            {filteredMovies.map((movie) => {
              const extension = getMovieExtension(movie.name);
              const sizeText = formatFileSize(movie.size);
              const title = formatMovieTitle(movie.name);
              const dateText = movie.updated_at
                ? new Date(movie.updated_at).toLocaleDateString()
                : 'Recent';

              return (
                <div key={movie.path || movie.name} className="movie-card">
                  <div
                    className="movie-poster-box"
                    onClick={() => handlePlayMovie(movie)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handlePlayMovie(movie);
                      }
                    }}
                    aria-label={`Play ${title}`}
                  >
                    <span className="movie-badge-size">{sizeText}</span>
                    <span className="movie-badge-format">{extension}</span>

                    <Clapperboard size={56} className="movie-poster-watermark" />

                    <div className="movie-play-overlay">
                      <div className="movie-play-button-circle">
                        <Play size={24} fill="currentColor" />
                      </div>
                    </div>
                  </div>

                  <div className="movie-info">
                    <h3 className="movie-title" title={movie.name}>
                      {title}
                    </h3>
                    <div className="movie-meta">
                      <span>{dateText}</span>
                      <button
                        type="button"
                        className="movie-action-btn"
                        onClick={() => handlePlayMovie(movie)}
                        title="Watch movie"
                        aria-label={`Play ${movie.name}`}
                      >
                        <Play size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          </>}
          </>
        )}
      </main>

      {/* Video Player Modal */}
      <MoviePlayerModal
        movie={activePlayerMovie}
        onClose={() => setActivePlayerMovie(null)}
      />
    </div>
  );
}
