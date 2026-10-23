import { useState } from "react";
import {
  Download,
  FileText,
  FolderPlus,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
export default function Directories({
  visible,
  files,
  folders,
  currentFolder,
  setCurrentFolder,
  filesLoading,
  setFilesLoading,
  loadFiles,
  token,
  selectedFiles,
  setSelectedFiles,
  uploading,
  uploadProgress,
  uploadConflicts,
  onResolveUploadConflict,
  onCancelUploadConflict,
  fileInputRef,
  onUpload,
  onCreateFolder,
  onCreateNote,
  onOpenTextFile,
  onDeleteFolder,
  onDeleteFile,
  formatFileSize,
  formatFileType,
  isVideoFile,
}) {
  const [menu, setMenu] = useState(false);
  const [folderForm, setFolderForm] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [noteForm, setNoteForm] = useState(false);
  const [noteName, setNoteName] = useState("note.txt");
  const [noteContent, setNoteContent] = useState("");
  const [folderContextMenu, setFolderContextMenu] = useState(null);
  const [noteTargetFolder, setNoteTargetFolder] = useState("");
  const [search, setSearch] = useState("");
  const [preview, setPreview] = useState(null);
  const [selectedPaths, setSelectedPaths] = useState([]);
  const [filesToDelete, setFilesToDelete] = useState(null);
  if (!visible) return null;
  const matching = files.filter((f) =>
    f.name.toLowerCase().includes(search.toLowerCase()),
  );
  const selectedFilesForActions = matching.filter((file) =>
    selectedPaths.includes(file.path),
  );
  const allVisibleSelected =
    matching.length > 0 &&
    matching.every((file) => selectedPaths.includes(file.path));
  const toggleFileSelection = (filePath) =>
    setSelectedPaths((paths) =>
      paths.includes(filePath)
        ? paths.filter((path) => path !== filePath)
        : [...paths, filePath],
    );
  const toggleVisibleSelection = () =>
    setSelectedPaths((paths) =>
      allVisibleSelected
        ? paths.filter((path) => !matching.some((file) => file.path === path))
        : [...new Set([...paths, ...matching.map((file) => file.path)])],
    );
  const downloadSelected = () =>
    selectedFilesForActions.forEach((file, index) =>
      window.setTimeout(() => {
        const link = document.createElement("a");
        link.href = `${file.url}&download=true&token=${encodeURIComponent(token)}`;
        link.download = file.name;
        document.body.appendChild(link);
        link.click();
        link.remove();
      }, index * 250),
    );
  return (
    <section className="panel">
      <div className="section-heading">
        <div>
          <h2>
            Storage ({files.length} {files.length === 1 ? "file" : "files"})
          </h2>
          <nav className="storage-breadcrumbs">
            <Button
              type="button"
              className="breadcrumb-button"
              onClick={() => {
                setCurrentFolder("");
                setFilesLoading(true);
                loadFiles("");
              }}
            >
              Storage
            </Button>
            {currentFolder
              .split("/")
              .filter(Boolean)
              .map((part, i, parts) => {
                const path = parts.slice(0, i + 1).join("/");
                return (
                  <span className="breadcrumb-part" key={path}>
                    {" "}
                    /{" "}
                    <Button
                      type="button"
                      className="breadcrumb-button"
                      onClick={() => {
                        setCurrentFolder(path);
                        setFilesLoading(true);
                        loadFiles(path);
                      }}
                    >
                      {part}
                    </Button>
                  </span>
                );
              })}
          </nav>
        </div>
        <div className="storage-menu">
          <Button
            type="button"
            className="secondary-button"
            onClick={() => setMenu(!menu)}
          >
            Actions
          </Button>
          {menu && (
            <div className="storage-menu-dropdown">
              <Button
                type="button"
                onClick={() => {
                  setFolderForm(!folderForm);
                  setMenu(false);
                }}
              >
                <FolderPlus size={16} /> New folder
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setMenu(false);
                  setNoteName("note.txt");
                  setNoteContent("");
                  setNoteTargetFolder(currentFolder);
                  setNoteForm(true);
                }}
              >
                <FileText size={16} /> Create note (.txt)
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setFilesLoading(true);
                  loadFiles(currentFolder);
                  setMenu(false);
                }}
              >
                <RefreshCw size={16} /> Refresh
              </Button>
            </div>
          )}
        </div>
      </div>
      {folderForm && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onCreateFolder(folderName);
            setFolderName("");
            setFolderForm(false);
          }}
          className="create-folder-form"
        >
          <p className="create-folder-label">New folder name</p>
          <input
            value={folderName}
            onChange={(event) => setFolderName(event.target.value)}
            required
          />
          <Button type="submit">Create Folder</Button>
        </form>
      )}
      {noteForm && (
        <Modal open onClose={() => setNoteForm(false)} className="note-modal" labelledBy="create-note-title">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              onCreateNote(event, noteName, noteContent, noteTargetFolder).then((created) => {
                if (created) {
                  setNoteForm(false);
                  setNoteTargetFolder("");
                }
              });
            }}
          >
            <h2 id="create-note-title">Create note</h2>
            <label className="note-field">
              File name
              <input
                value={noteName}
                onChange={(event) => setNoteName(event.target.value)}
                required
              />
            </label>
            <label className="note-field">
              Content
              <textarea
                value={noteContent}
                onChange={(event) => setNoteContent(event.target.value)}
              />
            </label>
            <div className="modal-actions">
              <Button type="button" className="secondary-button" onClick={() => setNoteForm(false)}>
                Cancel
              </Button>
              <Button type="submit">Create note</Button>
            </div>
          </form>
        </Modal>
      )}
      {filesToDelete && (
        <Modal
          open
          onClose={() => setFilesToDelete(null)}
          className="delete-confirmation-modal"
          labelledBy="delete-files-title"
        >
          <h2 id="delete-files-title">
            Delete {filesToDelete.length === 1 ? "file" : `${filesToDelete.length} files`}?
          </h2>
          {filesToDelete.length === 1 ? (
            <p>Delete “{filesToDelete[0].name}”?</p>
          ) : (
            <p>This will permanently delete the {filesToDelete.length} selected files.</p>
          )}
          <div className="modal-actions">
            <Button type="button" className="secondary-button" onClick={() => setFilesToDelete(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              className="delete-button"
              onClick={async () => {
                const deletedPaths = [];
                const failedFiles = [];
                for (const file of filesToDelete) {
                  if (await onDeleteFile(file)) deletedPaths.push(file.path);
                  else failedFiles.push(file);
                }
                setSelectedPaths((paths) => paths.filter((path) => !deletedPaths.includes(path)));
                setFilesToDelete(failedFiles.length ? failedFiles : null);
              }}
            >
              Delete
            </Button>
          </div>
        </Modal>
      )}
      <form onSubmit={onUpload} className="upload-form">
        <p className="upload-location">
          Uploading to: <strong>/{currentFolder || "Storage"}</strong>
        </p>
        <div className="file-upload-row">
          <input
            type="file"
            ref={fileInputRef}
            multiple
            onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))}
          />
          <Button type="submit" disabled={!selectedFiles.length || uploading}>
            <Upload size={16} />{" "}
            <span className="upload-button-label">
              {uploading ? "Uploading..." : "Upload file"}
            </span>
          </Button>
        </div>
        {uploadProgress && (
          <div className="upload-progress-container">
            Uploading: {uploadProgress.percentage}%
            <div className="progress-bar-track">
              <div
                className="progress-bar-fill"
                style={{ width: `${uploadProgress.percentage}%` }}
              />
            </div>
          </div>
        )}
      </form>
      {uploadConflicts && (
        <Modal open onClose={onCancelUploadConflict} className="upload-conflict-modal" labelledBy="upload-conflict-title">
            <h2 id="upload-conflict-title">Files already exist</h2>
            <p>
              Choose whether to replace the existing files or add copies with
              numbered names.
            </p>
            <ul>
              {uploadConflicts.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
            <div className="modal-actions">
              <Button
                type="button"
                className="secondary-button"
                onClick={() => onResolveUploadConflict("add")}
              >
                Add as copies
              </Button>
              <Button
                type="button"
                className="delete-button"
                onClick={() => onResolveUploadConflict("replace")}
              >
                Replace files
              </Button>
              <Button
                type="button"
                className="secondary-button"
                onClick={onCancelUploadConflict}
              >
                Cancel
              </Button>
            </div>
        </Modal>
      )}
      {filesLoading ? (
        <p className="empty-state">Loading storage...</p>
      ) : (
        <>
          <div className="folder-grid">
            {folders.map((folder) => (
              <Button
                type="button"
                className="folder-card"
                key={folder.path}
                onContextMenu={(event) => {
                  event.preventDefault();
                  setFolderContextMenu({ x: event.clientX, y: event.clientY, folder });
                }}
                onClick={() => {
                  setFolderContextMenu(null);
                  setCurrentFolder(folder.path);
                  setFilesLoading(true);
                  loadFiles(folder.path);
                }}
              >
                📁 <span className="folder-name">{folder.name}</span>
              </Button>
            ))}
          </div>
          {folderContextMenu && (
            <>
              <div className="context-menu-dismiss" onClick={() => setFolderContextMenu(null)} onContextMenu={(event) => { event.preventDefault(); setFolderContextMenu(null); }} />
              <div className="folder-context-menu" style={{ left: folderContextMenu.x, top: folderContextMenu.y }}>
                <Button type="button" onClick={() => { setCurrentFolder(folderContextMenu.folder.path); setFolderContextMenu(null); setNoteName("note.txt"); setNoteContent(""); setNoteTargetFolder(folderContextMenu.folder.path); setNoteForm(true); }}>
                  <FileText size={16} /> Create note here
                </Button>
                <Button type="button" onClick={() => { setCurrentFolder(folderContextMenu.folder.path); setFilesLoading(true); loadFiles(folderContextMenu.folder.path); setFolderContextMenu(null); }}>
                  Open folder
                </Button>
              </div>
            </>
          )}
          {files.length > 0 && (
            <div className="file-table-filters mt-4">
              <input
                type="search"
                value={search}
                placeholder="Search file name"
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          )}
          {selectedFilesForActions.length > 0 && (
            <div className="bulk-file-actions">
              <span>{selectedFilesForActions.length} selected</span>
              <Button
                type="button"
                className="secondary-button"
                onClick={downloadSelected}
              >
                <Download size={16} /> Download selected
              </Button>
              <Button
                type="button"
                className="delete-button"
                onClick={async () => {
                  setFilesToDelete(selectedFilesForActions);
                }}
              >
                <Trash2 size={16} /> Delete selected
              </Button>
            </div>
          )}
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      aria-label="Select all visible files"
                      checked={allVisibleSelected}
                      onChange={toggleVisibleSelection}
                    />
                  </th>
                  <th>File Name</th>
                  <th>Type</th>
                  <th>Size</th>
                  <th>Uploaded</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {matching.map((file) => (
                  <tr key={file.path}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Select ${file.name}`}
                        checked={selectedPaths.includes(file.path)}
                        onChange={() => toggleFileSelection(file.path)}
                      />
                    </td>
                    <td>
                      <a
                        href={`${file.url}&token=${encodeURIComponent(token)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="file-link"
                      >
                        {file.name}
                      </a>
                    </td>
                    <td>{formatFileType(file)}</td>
                    <td>{formatFileSize(file.size)}</td>
                    <td>
                      {file.updated_at
                        ? new Date(file.updated_at).toLocaleDateString()
                        : "—"}
                    </td>
                    <td>
                      <div className="table-actions">
                        {isVideoFile(file) && (
                          <Button
                            type="button"
                            className="secondary-button"
                            onClick={() => setPreview(file)}
                          >
                            Play
                          </Button>
                        )}
                        {file.name.toLowerCase().endsWith(".txt") && (
                          <Button
                            type="button"
                            className="secondary-button"
                            onClick={() => onOpenTextFile(file)}
                          >
                            View
                          </Button>
                        )}
                        <a
                          href={`${file.url}&download=true&token=${encodeURIComponent(token)}`}
                          className="download-link"
                          download
                        >
                          Download
                        </a>
                        <Button
                          type="button"
                          className="delete-button"
                          onClick={() => setFilesToDelete([file])}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {preview && (
            <Modal open onClose={() => setPreview(null)} className="video-preview-modal">
                <h2>{preview.name}</h2>
                <Button
                  type="button"
                  className="modal-close-button"
                  onClick={() => setPreview(null)}
                >
                  ×
                </Button>
                <video
                  className="video-preview"
                  controls
                  autoPlay
                  src={`${preview.url}&token=${encodeURIComponent(token)}`}
                />
            </Modal>
          )}
        </>
      )}
    </section>
  );
}
