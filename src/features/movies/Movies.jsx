import { Search, Film, Folder, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { useMovies } from './useMovies';
import { MovieCard } from './MovieCard';
import { MoviePlayerModal } from './MoviePlayerModal';
import './movies.css';

export default function Movies({
  visible = true,
  currentUser = null,
  onCountChange = null,
}) {
  const {
    currentFolder,
    folders,
    movies,
    loading,
    error,
    search,
    handleSearchChange,
    handleOpenFolder,
    handleNavigateFolder,
    activePlayerMovie,
    setActivePlayerMovie,
    deleteTarget,
    setDeleteTarget,
    deleting,
    handleConfirmDelete,
    handlePlay,
  } = useMovies({ onCountChange, visible });

  if (!visible) return null;

  const isAdmin = currentUser?.role === 'administrator';
  const canDeleteFolder = (folder) =>
    isAdmin || (currentUser && folder.uploader?.id === currentUser.id);
  const canDeleteMovie = (movie) =>
    isAdmin || (currentUser && movie.uploader?.id === currentUser.id);

  return (
    <section className="movies-feature" aria-label="Movies Collection">
      <div className="movies-header">
        <nav className="movies-breadcrumbs" aria-label="Movies folder navigation">
          {currentFolder === 'Movies' ? (
            <span className="movies-breadcrumb-current">
              <Film size={16} className="text-blue-500" />
              Movies
            </span>
          ) : (
            <>
              <button
                type="button"
                className="movies-breadcrumb-link"
                onClick={() => handleNavigateFolder('Movies')}
              >
                <Film size={15} />
                Movies
              </button>
              {currentFolder
                .slice('Movies/'.length)
                .split('/')
                .map((segment, idx, arr) => {
                  const subPath = 'Movies/' + arr.slice(0, idx + 1).join('/');
                  const isCurrent = idx === arr.length - 1;
                  return (
                    <span key={subPath} className="movies-breadcrumb-item">
                      <span className="movies-breadcrumb-separator">/</span>
                      {isCurrent ? (
                        <span className="movies-breadcrumb-current">{segment}</span>
                      ) : (
                        <button
                          type="button"
                          className="movies-breadcrumb-link"
                          onClick={() => handleNavigateFolder(subPath)}
                        >
                          {segment}
                        </button>
                      )}
                    </span>
                  );
                })}
            </>
          )}
        </nav>

        <div className="movies-actions-bar">
          <div className="movies-search-box">
            <Search size={16} />
            <input
              type="text"
              className="movies-search-input"
              placeholder="Search movies…"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              aria-label="Search movies"
            />
          </div>
        </div>
      </div>

      {error && <div className="error-message mb-4">{error}</div>}

      {loading ? (
        <div className="text-center py-12 text-slate-500">
          Loading movies…
        </div>
      ) : folders.length === 0 && movies.length === 0 ? (
        <div className="movies-empty">
          <div className="movies-empty-icon">🍿</div>
          <h3>{search ? 'No matching movies or folders found' : 'No movies or folders yet'}</h3>
          <p>
            {search
              ? `No items matched your search query "${search}". Try searching for another title.`
              : currentFolder === 'Movies'
                ? 'Your dedicated Movies vault is empty. You can add folders or upload movies in Storage under the Movies folder.'
                : 'This folder is empty. Upload movies or add folders via the Storage section.'}
          </p>
        </div>
      ) : (
        <>
          {folders.length > 0 && (
            <div className="movies-folders-section">
              <h3 className="movies-section-title">
                <Folder size={17} className="text-amber-500" />
                Folders ({folders.length})
              </h3>
              <div className="movies-folder-grid">
                {folders.map((folder) => (
                  <div
                    key={folder.path}
                    className="movies-folder-card"
                    onClick={() => handleOpenFolder(folder)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleOpenFolder(folder);
                      }
                    }}
                    aria-label={`Open folder ${folder.name}`}
                  >
                    <div className="movies-folder-card-main">
                      <span className="movies-folder-icon">📁</span>
                      <div className="movies-folder-details">
                        <span className="movies-folder-name" title={folder.name}>
                          {folder.name}
                        </span>
                        {folder.uploader && (
                          <span className="movies-folder-meta">
                            {folder.uploader.name || folder.uploader.username}
                          </span>
                        )}
                      </div>
                    </div>
                    {canDeleteFolder(folder) && (
                      <button
                        type="button"
                        className="movies-folder-delete-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget({ ...folder, type: 'folder' });
                        }}
                        title={`Delete folder ${folder.name}`}
                        aria-label={`Delete folder ${folder.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {movies.length > 0 ? (
            <div className="movies-files-section">
              {folders.length > 0 && (
                <h3 className="movies-section-title">
                  <Film size={17} className="text-blue-500" />
                  Movies ({movies.length})
                </h3>
              )}
              <div className="movies-grid">
                {movies.map((movie) => (
                  <MovieCard
                    key={movie.path || movie.name}
                    movie={movie}
                    onPlay={handlePlay}
                    onDelete={(m) => setDeleteTarget(m)}
                    canDelete={canDeleteMovie(movie)}
                  />
                ))}
              </div>
            </div>
          ) : folders.length > 0 ? (
            <div className="movies-no-direct-files">
              No movie files directly in this folder.
            </div>
          ) : null}
        </>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <Modal
          open={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
          className="delete-confirmation-modal"
          labelledBy="delete-item-title"
        >
          <h2 id="delete-item-title">
            Delete {deleteTarget.type === 'folder' ? 'folder' : 'movie'}?
          </h2>
          <p>
            Are you sure you want to permanently delete{' '}
            <strong>“{deleteTarget.name}”</strong>
            {deleteTarget.type === 'folder' ? ' and all its contents' : ''} from your Movies vault?
          </p>
          <div className="modal-actions">
            <Button
              type="button"
              className="secondary-button"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="delete-button"
              onClick={handleConfirmDelete}
              disabled={deleting}
            >
              {deleting ? 'Deleting…' : 'Delete'}
            </Button>
          </div>
        </Modal>
      )}

      {/* Movie Video Player Modal */}
      <MoviePlayerModal
        movie={activePlayerMovie}
        onClose={() => setActivePlayerMovie(null)}
      />
    </section>
  );
}
