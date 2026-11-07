import { useState, useRef } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { UploadCloud, Video, X } from 'lucide-react';
import { formatFileSize } from './utils';

export function MovieUploadModal({
  open,
  onClose,
  onUpload,
  uploading = false,
  uploadProgress = null,
}) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setSelectedFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelect = (e) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (selectedFile && !uploading) {
      onUpload(selectedFile);
    }
  };

  const handleModalClose = () => {
    if (uploading) return;
    setSelectedFile(null);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleModalClose}
      className="movie-upload-modal"
      labelledBy="upload-movie-title"
    >
      <div className="section-heading">
        <h2 id="upload-movie-title">Upload Movie</h2>
        <Button
          type="button"
          className="modal-close-button"
          onClick={handleModalClose}
          disabled={uploading}
          aria-label="Close"
        >
          ×
        </Button>
      </div>

      <form onSubmit={handleFormSubmit}>
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*,.mp4,.mkv,.avi,.mov,.webm,.m4v"
          style={{ display: 'none' }}
          onChange={handleFileSelect}
        />

        {!selectedFile ? (
          <div
            className={`movie-dropzone ${dragActive ? 'drag-active' : ''}`}
            onClick={() => fileInputRef.current?.click()}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
            <UploadCloud size={44} className="movie-dropzone-icon" />
            <div className="movie-dropzone-text">
              Click to select a movie or drag & drop video file here
            </div>
            <div className="movie-dropzone-sub">
              Supported formats: MP4, MKV, AVI, MOV, WEBM, M4V
            </div>
          </div>
        ) : (
          <ul className="storage-upload-file-list">
            <li className="storage-upload-file-item">
            <div className="flex items-center gap-2 overflow-hidden">
              <Video size={18} className="text-blue-600 shrink-0" />
              <span className="truncate">{selectedFile.name}</span>
              <span className="text-xs text-slate-500 shrink-0">
                ({formatFileSize(selectedFile.size)})
              </span>
            </div>
            {!uploading && (
              <button
                type="button"
                className="text-slate-400 hover:text-slate-600 p-1"
                onClick={() => setSelectedFile(null)}
                aria-label="Remove selected file"
              >
                <X size={16} />
              </button>
            )}
            </li>
          </ul>
        )}

        {uploading && uploadProgress && (
          <div className="movie-progress-wrapper">
            <div className="movie-progress-bar-bg">
              <div
                className="movie-progress-bar-fill"
                style={{ width: `${uploadProgress.percentage}%` }}
              />
            </div>
            <div className="movie-progress-meta">
              <span>{uploadProgress.percentage}% uploaded</span>
              {uploadProgress.speed > 0 && (
                <span>{formatFileSize(uploadProgress.speed)}/s</span>
              )}
            </div>
          </div>
        )}

        <div className="modal-actions">
          <Button
            type="button"
            className="secondary-button"
            onClick={handleModalClose}
            disabled={uploading}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={!selectedFile || uploading}
          >
            {uploading ? 'Uploading…' : 'Start Upload'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default MovieUploadModal;
