import { Modal } from '@/components/ui/modal';
import { formatMovieTitle } from './utils';

export function MoviePlayerModal({ movie, onClose }) {
  if (!movie) return null;

  const title = formatMovieTitle(movie.name);

  return (
    <Modal
      open={Boolean(movie)}
      onClose={onClose}
      className="movie-cinema-modal"
      labelledBy="movie-player-title"
    >
      <div className="movie-cinema-header">
        <h2 id="movie-player-title" className="movie-cinema-title">
          🎬 {title}
        </h2>
        <button
          type="button"
          className="modal-close-button text-white"
          onClick={onClose}
          aria-label="Close Player"
        >
          ×
        </button>
      </div>
      <video
        className="movie-video-frame"
        controls
        autoPlay
        src={movie.streamUrl}
        playsInline
      >
        Your browser does not support HTML5 video streaming.
      </video>
    </Modal>
  );
}

export default MoviePlayerModal;
