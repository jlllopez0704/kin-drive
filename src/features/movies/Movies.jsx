import { Search, Plus, Film } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { useMovies } from './useMovies';
import { MovieCard } from './MovieCard';
import { MoviePlayerModal } from './MoviePlayerModal';
import { MovieUploadModal } from './MovieUploadModal';
import './movies.css';

export default function Movies({
  visible = true,
  currentUser = null,
  onCountChange = null,
}) {
  const {
    movies,
    loading,
    error,
    search,
    handleSearchChange,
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
  } = useMovies({ onCountChange });

  if (!visible) return null;

  const canDelete = currentUser?.role === 'administrator' || true;

  return (
    <section className="movies-feature" aria-label="Movies Collection">
      <div className="movies-header">
        <div className="movies-title-area">
          <div className="movies-title-icon" aria-hidden="true">
            🎬
          </div>
          <div className="movies-title-text">
            <h2>Family Movies</h2>
            <p>Your private family cinema & video vault</p>
          </div>
        </div>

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

          <button
            type="button"
            className="movies-upload-trigger-btn"
            onClick={() => setUploadModalOpen(true)}
          >
            <Plus size={16} />
            Upload Movie
          </button>
        </div>
      </div>

      {error && <div className="error-message mb-4">{error}</div>}

      {loading ? (
        <div className="text-center py-12 text-slate-500">
          Loading movies…
        </div>
      ) : movies.length === 0 ? (
        <div className="movies-empty">
          <div className="movies-empty-icon">🍿</div>
          <h3>{search ? 'No matching movies found' : 'No movies yet'}</h3>
          <p>
            {search
              ? `No movies matched your search query "${search}". Try searching for another title.`
              : 'Your dedicated Movies vault is empty. Upload your first family video or favorite movie to watch anytime!'}
          </p>
          {!search && (
            <Button
              type="button"
              onClick={() => setUploadModalOpen(true)}
            >
              <Film size={16} className="mr-1.5" />
              Upload Movie
            </Button>
          )}
        </div>
      ) : (
        <div className="movies-grid">
          {movies.map((movie) => (
            <MovieCard
              key={movie.path || movie.name}
              movie={movie}
              onPlay={handlePlay}
              onDelete={(m) => setDeleteTarget(m)}
              canDelete={canDelete}
            />
          ))}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <Modal
          open={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
          className="delete-confirmation-modal"
          labelledBy="delete-movie-title"
        >
          <h2 id="delete-movie-title">Delete movie?</h2>
          <p>
            Are you sure you want to permanently delete{' '}
            <strong>“{deleteTarget.name}”</strong> from your Movies vault?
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

      {/* Upload Movie Modal */}
      <MovieUploadModal
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onUpload={handleUpload}
        uploading={uploading}
        uploadProgress={uploadProgress}
      />
    </section>
  );
}
