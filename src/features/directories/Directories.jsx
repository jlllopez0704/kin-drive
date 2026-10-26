import { useEffect, useRef, useState } from "react";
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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
export default function Directories({
  visible,
  files,
  folders,
  currentFolder,
  setCurrentFolder,
  filesLoading,
  setFilesLoading,
  loadFiles,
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
  onUpdateNote,
  textFile,
  textContent,
  setTextContent,
  isTextEditing,
  setTextEditing,
  isTextSaving,
  showNoteModal,
  onCloseTextFile,
  onGetDownloadUrl,
  pagination,
  page,
  search,
  onSearchChange,
  fileFormat,
  onFileFormatChange,
  fileSizeOrder,
  onFileSizeOrderChange,
  onPageChange,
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
  const folderContextMenuRef = useRef(null);
  const [noteTargetFolder, setNoteTargetFolder] = useState("");
  const [preview, setPreview] = useState(null);
  const [selectedFilesByPath, setSelectedFilesByPath] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [uploadConflictAction, setUploadConflictAction] = useState("skip");
  useEffect(() => {
    if (uploadConflicts) setUploadConflictAction("skip");
  }, [uploadConflicts]);
  useEffect(() => {
    if (!folderContextMenu) return undefined;

    const dismiss = (event) => {
      if (event.type === "keydown" && event.key !== "Escape") return;
      if (event.type === "pointerdown" && folderContextMenuRef.current?.contains(event.target)) return;
      setFolderContextMenu(null);
    };

    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", dismiss);
    };
  }, [folderContextMenu]);
  if (!visible) return null;
  const matching = files;
  const selectedFilesForActions = Object.values(selectedFilesByPath);
  const allVisibleSelected =
    matching.length > 0 &&
    matching.every((file) => selectedFilesByPath[file.path]);
  const toggleFileSelection = (file) =>
    setSelectedFilesByPath((selected) => {
      const next = { ...selected };
      if (next[file.path]) delete next[file.path];
      else next[file.path] = file;
      return next;
    });
  const toggleVisibleSelection = () =>
    setSelectedFilesByPath((selected) =>
      allVisibleSelected
        ? Object.fromEntries(Object.entries(selected).filter(([filePath]) => !matching.some((file) => file.path === filePath)))
        : { ...selected, ...Object.fromEntries(matching.map((file) => [file.path, file])) },
    );
  const openFile = async (file, download = false, inline = false) => {
    try {
      const ticketUrl = await onGetDownloadUrl(file.path);
      const url = ticketUrl && inline ? `${ticketUrl}${ticketUrl.includes("?") ? "&" : "?"}inline=true` : ticketUrl;
      if (!url) return;
      if (download) window.location.assign(url);
      else window.open(url, "_blank", "noopener,noreferrer");
    } catch (error) {
      console.error("Unable to open file:", error);
    }
  };
  const previewFile = async (file) => {
    try {
      const url = await onGetDownloadUrl(file.path);
      if (url) setPreview({ ...file, url });
    } catch (error) {
      console.error("Unable to preview file:", error);
    }
  };
  const previewType = (file) => {
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg"].includes(extension)) return "image";
    if (extension === "pdf") return "pdf";
    if (["doc", "docx", "ppt", "pptx"].includes(extension)) return "office";
    return null;
  };
  const downloadSelected = async () => {
    for (const [index, file] of selectedFilesForActions.entries()) {
      window.setTimeout(async () => {
        const url = await onGetDownloadUrl(file.path);
        if (!url) return;
        const link = document.createElement("a");
        link.href = url;
        link.download = file.name;
        document.body.appendChild(link);
        link.click();
        link.remove();
      }, index * 250);
    }
  };
  return (
    <section className="panel">
      <div className="section-heading">
        <div>
          <h2>
            Storage ({pagination.total} {pagination.total === 1 ? "file" : "files"})
          </h2>
          <nav className="storage-breadcrumbs">
            <Button
              type="button"
              className="breadcrumb-button"
              onClick={() => {
                setCurrentFolder("");
                setFilesLoading(true);
                loadFiles("", 1, search);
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
                        loadFiles(path, 1, search);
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
                  loadFiles(currentFolder, 1, search);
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
          <Input
            value={folderName}
            onChange={(event) => setFolderName(event.target.value)}
            required
          />
          <Button className="mx-2" type="submit">
            Create Folder
          </Button>
        </form>
      )}
      {noteForm && (
        <Modal
          open
          onClose={() => setNoteForm(false)}
          className="note-modal"
          labelledBy="create-note-title"
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              onCreateNote(event, noteName, noteContent, noteTargetFolder).then(
                (created) => {
                  if (created) {
                    setNoteForm(false);
                    setNoteTargetFolder("");
                  }
                },
              );
            }}
          >
            <h2 id="create-note-title">Create note</h2>
            <label className="note-field">
              File name
              <Input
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
              <Button
                type="button"
                className="secondary-button"
                onClick={() => setNoteForm(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Create note</Button>
            </div>
          </form>
        </Modal>
      )}
      {deleteTarget && (
        <Modal
          open
          onClose={() => setDeleteTarget(null)}
          className="delete-confirmation-modal"
          labelledBy="delete-confirmation-title"
        >
          <h2 id="delete-confirmation-title">
            {deleteTarget.type === "folder"
              ? "Delete folder?"
              : `Delete ${deleteTarget.files.length === 1 ? "file" : `${deleteTarget.files.length} files`}?`}
          </h2>
          {deleteTarget.type === "folder" ? (
            <p>This will permanently delete “{deleteTarget.folder.name}” and all of its contents.</p>
          ) : deleteTarget.files.length === 1 ? (
            <p>Delete “{deleteTarget.files[0].name}”?</p>
          ) : (
            <p>
              This will permanently delete the {deleteTarget.files.length} selected
              files.
            </p>
          )}
          <div className="modal-actions">
            <Button
              type="button"
              className="secondary-button"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="delete-button"
              onClick={async () => {
                if (deleteTarget.type === "folder") {
                  const deleted = await onDeleteFolder(deleteTarget.folder);
                  if (deleted) setDeleteTarget(null);
                  return;
                }
                const deletedPaths = [];
                const failedFiles = [];
                for (const file of deleteTarget.files) {
                  if (await onDeleteFile(file)) deletedPaths.push(file.path);
                  else failedFiles.push(file);
                }
                setSelectedFilesByPath((selected) => Object.fromEntries(
                  Object.entries(selected).filter(([filePath]) => !deletedPaths.includes(filePath)),
                ));
                setDeleteTarget(failedFiles.length ? { type: "files", files: failedFiles } : null);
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
          <Input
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
        <Modal
          open
          onClose={onCancelUploadConflict}
          className="upload-conflict-modal"
          labelledBy="upload-conflict-title"
          height={550}
        >
          <div className="flex h-full min-h-0 flex-col">
            <h2 id="upload-conflict-title">File(s) already exist</h2>
            <p className="text-sm text-muted-foreground">
              Choose what to do with files that already exist.
            </p>
            <ul className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto mt-3">
              {uploadConflicts.map((name) => (
                <li
                  className="rounded-md bg-blue-100/50 px-3 py-2 text-sm text-blue-900 dark:bg-blue-950/40 dark:text-blue-200 my-1"
                  key={name}
                >
                  {name}
                </li>
              ))}
            </ul>
            <fieldset className="my-4 grid grid-cols-3 gap-3">
              <legend className="sr-only">Action for existing files</legend>
              {[
                ["skip", "Skip existing files and upload the rest"],
                ["add", "Add existing files as numbered copies"],
                ["replace", "Replace existing files"],
              ].map(([action, label]) => (
                <label className="flex cursor-pointer items-start gap-2 text-sm" key={action}>
                  <input
                    type="radio"
                    name="upload-conflict-action"
                    value={action}
                    checked={uploadConflictAction === action}
                    onChange={() => setUploadConflictAction(action)}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            <div className="modal-actions">
              <Button
                type="button"
                className="delete-button"
                onClick={() => onResolveUploadConflict(uploadConflictAction)}
              >
                Confirm
              </Button>
              <Button
                type="button"
                className="secondary-button"
                onClick={onCancelUploadConflict}
              >
                Cancel
              </Button>
            </div>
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
                  setFolderContextMenu({
                    x: Math.min(event.clientX, window.innerWidth - 180),
                    y: Math.min(event.clientY, window.innerHeight - 160),
                    folder,
                  });
                }}
                onClick={() => {
                  setFolderContextMenu(null);
                  setCurrentFolder(folder.path);
                  setFilesLoading(true);
                  loadFiles(folder.path, 1, search);
                }}
              >
                📁 <span className="folder-name">{folder.name}</span>
              </Button>
            ))}
          </div>
          {folderContextMenu && (
              <div
                ref={folderContextMenuRef}
                className="folder-context-menu"
                style={{ left: folderContextMenu.x, top: folderContextMenu.y }}
                onContextMenu={(event) => event.preventDefault()}
              >
                <Button
                  type="button"
                  className="delete-button"
                  onClick={() => {
                    setDeleteTarget({ type: "folder", folder: folderContextMenu.folder });
                    setFolderContextMenu(null);
                  }}
                >
                  Delete folder
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    setCurrentFolder(folderContextMenu.folder.path);
                    setFilesLoading(true);
                    loadFiles(folderContextMenu.folder.path, 1, search);
                    setFolderContextMenu(null);
                  }}
                >
                  Open folder
                </Button>
              </div>
          )}
          {(pagination.total > 0 || search || fileFormat) && (
            <div className="file-table-filters mt-4">
              <Input
                className="file-name-search-input"
                type="search"
                value={search}
                placeholder="Search file name"
                onChange={(e) => onSearchChange(e.target.value)}
              />
              <Select
                value={fileFormat || "all"}
                onValueChange={(value) => onFileFormatChange(value === "all" ? "" : value)}
              >
                <SelectTrigger className="file-format-select-trigger" aria-label="Filter files by format">
                  <SelectValue placeholder="All formats" />
                </SelectTrigger>
                <SelectContent className="file-format-select-content">
                  <SelectItem className="file-format-select-item" value="all">All formats</SelectItem>
                  <SelectItem className="file-format-select-item" value="image">Images</SelectItem>
                  <SelectItem className="file-format-select-item" value="pdf">PDF</SelectItem>
                  <SelectItem className="file-format-select-item" value="word">Word documents</SelectItem>
                  <SelectItem className="file-format-select-item" value="powerpoint">PowerPoint</SelectItem>
                  <SelectItem className="file-format-select-item" value="video">Videos</SelectItem>
                  <SelectItem className="file-format-select-item" value="other">Other formats</SelectItem>
                </SelectContent>
              </Select>
              <Select value={fileSizeOrder} onValueChange={onFileSizeOrderChange}>
                <SelectTrigger className="file-format-select-trigger" aria-label="Sort files by size">
                  <SelectValue placeholder="Sort by size" />
                </SelectTrigger>
                <SelectContent className="file-format-select-content">
                  <SelectItem className="file-format-select-item" value="recent">Default order</SelectItem>
                  <SelectItem className="file-format-select-item" value="largest">Largest to smallest</SelectItem>
                  <SelectItem className="file-format-select-item" value="smallest">Smallest to largest</SelectItem>
                </SelectContent>
              </Select>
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
                  setDeleteTarget({ type: "files", files: selectedFilesForActions });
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
                    <Input
                      type="checkbox"
                      className="h-4 w-4 min-w-4 accent-blue-600"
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
                      <Input
                        type="checkbox"
                        className="h-4 w-4 min-w-4 accent-blue-600"
                        aria-label={`Select ${file.name}`}
                        checked={Boolean(selectedFilesByPath[file.path])}
                        onChange={() => toggleFileSelection(file)}
                      />
                    </td>
                    <td>
                      <a
                        href={file.url}
                        onClick={(event) => { event.preventDefault(); openFile(file); }}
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
                            onClick={() => previewFile(file)}
                          >
                            Play
                          </Button>
                        )}
                        {previewType(file) === "pdf" ? (
                          <Button
                            type="button"
                            className="secondary-button"
                            onClick={() => openFile(file, false, true)}
                          >
                            View
                          </Button>
                        ) : previewType(file) === "image" && (
                          <Button
                            type="button"
                            className="secondary-button"
                            onClick={() => previewFile(file)}
                          >
                            View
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
                          href={file.url}
                          onClick={(event) => { event.preventDefault(); openFile(file, true); }}
                          className="download-link"
                          download
                        >
                          Download
                        </a>
                        <Button
                          type="button"
                          className="delete-button"
                          onClick={() => setDeleteTarget({ type: "files", files: [file] })}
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
          {pagination.totalPages > 1 && (
            <nav className="file-pagination" aria-label="File pages">
              <Button type="button" className="secondary-button" disabled={page <= 1 || filesLoading}
                onClick={() => onPageChange(page - 1)}>Previous</Button>
              <span>Page {page} of {pagination.totalPages}</span>
              <Button type="button" className="secondary-button" disabled={page >= pagination.totalPages || filesLoading}
                onClick={() => onPageChange(page + 1)}>Next</Button>
            </nav>
          )}
          {showNoteModal && textFile && (
            <Modal open onClose={onCloseTextFile} className="note-modal" labelledBy="view-note-title">
              <h2 id="view-note-title">{textFile.name}</h2>
              <form onSubmit={onUpdateNote}>
                <label className="note-field">
                  Content
                  <textarea value={textContent} readOnly={!isTextEditing}
                    onChange={(event) => setTextContent(event.target.value)} />
                </label>
                <div className="modal-actions">
                  {isTextEditing ? (
                    <Button type="submit" disabled={isTextSaving}>{isTextSaving ? 'Saving…' : 'Save'}</Button>
                  ) : (
                    <Button type="button" onClick={() => setTextEditing(true)}>Edit</Button>
                  )}
                  <Button type="button" className="secondary-button" onClick={onCloseTextFile}>Close</Button>
                </div>
              </form>
            </Modal>
          )}
          {preview && (
            <Modal
              open
              onClose={() => setPreview(null)}
              className="file-preview-modal"
              labelledBy="file-preview-title"
            >
              <h2 id="file-preview-title">{preview.name}</h2>
              <Button
                type="button"
                className="modal-close-button"
                onClick={() => setPreview(null)}
              >
                ×
              </Button>
              {isVideoFile(preview) ? (
                <video className="video-preview" controls autoPlay src={preview.url} />
              ) : previewType(preview) === "image" ? (
                <img className="file-image-preview" src={preview.url} alt={preview.name} />
              ) : previewType(preview) === "office" ? (
                <iframe
                  className="file-document-preview"
                  title={`Preview of ${preview.name}`}
                  src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(preview.url)}`}
                />
              ) : (
                <iframe className="file-document-preview" title={`Preview of ${preview.name}`} src={preview.url} />
              )}
            </Modal>
          )}
        </>
      )}
    </section>
  );
}
