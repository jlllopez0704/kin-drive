import { Play, Trash2, Clapperboard } from 'lucide-react';
import { formatFileSize, formatMovieTitle, getMovieExtension } from './utils';

export function MovieCard({ movie, onPlay, onDelete, canDelete = true }) {
  const extension = getMovieExtension(movie.name);
  const sizeText = formatFileSize(movie.size);
  const title = formatMovieTitle(movie.name);
  const dateText = movie.updated_at
    ? new Date(movie.updated_at).toLocaleDateString()
    : 'Recent';

  return (
    <div className="movie-card" data-testid={`movie-card-${movie.name}`}>
      <div
        className="movie-poster-box"
        onClick={() => onPlay(movie)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onPlay(movie);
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
          <div className="movie-actions">
            <button
              type="button"
              className="movie-action-btn"
              onClick={() => onPlay(movie)}
              title="Play movie"
              aria-label={`Play ${movie.name}`}
            >
              <Play size={15} />
            </button>
            {canDelete && (
              <button
                type="button"
                className="movie-action-btn delete"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(movie);
                }}
                title="Delete movie"
                aria-label={`Delete ${movie.name}`}
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default MovieCard;
