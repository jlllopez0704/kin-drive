import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  FolderInput,
  FolderPlus,
  Info,
  Lock,
  MoreVertical,
  Pencil,
  Play,
  RefreshCw,
  Share2,
  Trash2,
  Unlock,
  Upload,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { PinModal } from "@/components/ui/PinModal";
import { ShareModal } from "@/components/ui/ShareModal";
import { FeedbackPrompt } from "@/components/ui/FeedbackPrompt";
import { directoriesApi } from "./api";
import { toast } from "@/components/ui/toast";
import {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
} from "@/components/ui/context-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
function formatStorage(bytes) {
  if (bytes === null || bytes === undefined || isNaN(bytes)) return "0 GB";
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) {
    const formatted = gb >= 100 ? Math.round(gb) : (Number.isInteger(gb) ? gb : gb.toFixed(1));
    return `${formatted} GB`;
  }
  const mb = bytes / (1024 * 1024);
  return `${Math.round(mb)} MB`;
}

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
  pagination = { page: 1, pageSize: 10, total: 0, totalPages: 0 },
  page = 1,
  limit = 10,
  onLimitChange,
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
  storageInfo,
  currentUser,
}) {
  const [internalStorageInfo, setInternalStorageInfo] = useState(null);
  const activeStorageInfo = storageInfo || internalStorageInfo;

  useEffect(() => {
    let isMounted = true;
    directoriesApi
      .getStorageInfo()
      .then((data) => {
        if (isMounted && data) {
          setInternalStorageInfo(data);
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, [filesLoading]);

  const [menu, setMenu] = useState(false);
  const [folderForm, setFolderForm] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [noteForm, setNoteForm] = useState(false);
  const [noteName, setNoteName] = useState("note.txt");
  const [noteContent, setNoteContent] = useState("");
  const [downloadingFolderZip, setDownloadingFolderZip] = useState(null);
  const [fileActionMenu, setFileActionMenu] = useState(null);
  const fileActionMenuRef = useRef(null);
  const [shareItemTarget, setShareItemTarget] = useState(null);
  const [noteTargetFolder, setNoteTargetFolder] = useState("");
  const [preview, setPreview] = useState(null);
  const [selectedFilesByPath, setSelectedFilesByPath] = useState({});
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [fileDetails, setFileDetails] = useState(null);
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameName, setRenameName] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadDragActive, setUploadDragActive] = useState(false);
  const [uploadConflictAction, setUploadConflictAction] = useState("skip");
  const [pinModal, setPinModal] = useState({
    open: false,
    mode: "set-lock",
    target: null,
    type: "folder",
    title: "",
    description: "",
    actionLabel: "Save Lock PIN",
    onSuccessAction: null,
  });
  const [moveTarget, setMoveTarget] = useState(null);
  const [availableFolders, setAvailableFolders] = useState([]);
  const [loadingFolders, setLoadingFolders] = useState(false);
  const [selectedDestination, setSelectedDestination] = useState(null);
  const [isMoving, setIsMoving] = useState(false);
  const [moveFeedback, setMoveFeedback] = useState(null);

  const handleOpenMoveModal = async (filesToMove) => {
    setMoveTarget({ files: filesToMove });
    setSelectedDestination(null);
    setLoadingFolders(true);
    try {
      const folderList = await directoriesApi.getFolders();
      setAvailableFolders(folderList || []);
    } catch (err) {
      console.error("Failed to load folders:", err);
      setMoveFeedback({
        type: "error",
        message: err.message || "Failed to load available folders.",
      });
    } finally {
      setLoadingFolders(false);
    }
  };

  const handleConfirmMove = async () => {
    if (!moveTarget?.files?.length || !selectedDestination) return;
    setIsMoving(true);
    try {
      const paths = moveTarget.files.map((f) => f.path);
      await directoriesApi.moveFiles(paths, selectedDestination.path);
      const destName = selectedDestination.isRoot ? "Storage" : selectedDestination.name;

      setMoveTarget(null);
      setSelectedDestination(null);
      setSelectedFilesByPath({});

      await loadFiles(currentFolder, page, search);

      setMoveFeedback({
        type: "success",
        message: `Successfully moved to "${destName}"`,
      });
    } catch (err) {
      setMoveFeedback({
        type: "error",
        message: err.message || "Failed to move file.",
      });
    } finally {
      setIsMoving(false);
    }
  };
  const [internalLimit, setInternalLimit] = useState(limit || 10);
  const activeLimit = limit ?? internalLimit;
  const handleLimitChange = (newLimit) => {
    const parsed = Number(newLimit) || 10;
    if (onLimitChange) {
      onLimitChange(parsed);
    } else {
      setInternalLimit(parsed);
    }
  };
  const [prevConflicts, setPrevConflicts] = useState(uploadConflicts);
  if (uploadConflicts !== prevConflicts) {
    setPrevConflicts(uploadConflicts);
    if (uploadConflicts) {
      setUploadConflictAction("skip");
    }
  }

  useEffect(() => {
    if (!fileActionMenu) return undefined;

    const dismiss = (event) => {
      if (event.type === "keydown" && event.key !== "Escape") return;
      if (event.type === "pointerdown" && fileActionMenuRef.current?.contains(event.target)) return;
      setFileActionMenu(null);
    };

    const handleScroll = (event) => {
      if (fileActionMenuRef.current?.contains(event.target)) return;
      setFileActionMenu(null);
    };

    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", dismiss);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", dismiss);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [fileActionMenu]);

  const handleActionMenuToggle = (event, file) => {
    event.stopPropagation();
    if (fileActionMenu?.file?.path === file.path) {
      setFileActionMenu(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const menuWidth = 160;
    let left = rect.right - menuWidth;
    if (left < 10) left = 10;
    let top = rect.bottom + 4;
    if (top + 270 > window.innerHeight) {
      top = Math.max(10, rect.top - 240);
    }
    setFileActionMenu({
      file,
      x: left,
      y: top,
    });
  };
  const totalFiles = pagination?.total ?? files?.length ?? 0;
  const isClientPaginated = files.length > activeLimit;
  const matching = isClientPaginated
    ? files.slice((page - 1) * activeLimit, page * activeLimit)
    : files;
  const totalPages = pagination?.totalPages ?? (Math.ceil(totalFiles / activeLimit) || 1);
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
  const handleFolderLock = (folder) => {
    if (folder.isLocked) {
      setPinModal({
        open: true,
        mode: "unlock",
        target: folder,
        type: "folder",
        title: `Remove Lock: "${folder.name}"`,
        description: "Enter your 6-digit PIN to remove the lock password.",
        actionLabel: "Remove Lock",
        onSuccessAction: null,
      });
    } else {
      setPinModal({
        open: true,
        mode: "set-lock",
        target: folder,
        type: "folder",
        title: `Set Lock: "${folder.name}"`,
        description: "Set a 6-digit numeric PIN password for this folder.",
        actionLabel: "Save Lock PIN",
        onSuccessAction: null,
      });
    }
  };

  const handleFileLock = (file) => {
    if (file.isLocked) {
      setPinModal({
        open: true,
        mode: "unlock",
        target: file,
        type: "file",
        title: `Remove Lock: "${file.name}"`,
        description: "Enter your 6-digit PIN to remove the lock password.",
        actionLabel: "Remove Lock",
        onSuccessAction: null,
      });
    } else {
      setPinModal({
        open: true,
        mode: "set-lock",
        target: file,
        type: "file",
        title: `Set Lock: "${file.name}"`,
        description: "Set a 6-digit numeric PIN password for this file.",
        actionLabel: "Save Lock PIN",
        onSuccessAction: null,
      });
    }
  };

  const handleOpenFolder = (folder) => {
    if (folder.isLocked) {
      setPinModal({
        open: true,
        mode: "verify-open",
        target: folder,
        type: "folder",
        title: `Locked Folder: "${folder.name}"`,
        description: "This folder is locked. Enter the 6-digit PIN to open it.",
        actionLabel: "Open Folder",
        onSuccessAction: () => {
          setCurrentFolder(folder.path);
          setFilesLoading(true);
          loadFiles(folder.path, 1, search);
        },
      });
      return;
    }
    setCurrentFolder(folder.path);
    setFilesLoading(true);
    loadFiles(folder.path, 1, search);
  };

  const handleDownloadFolderAsZip = (folder) => {
    if (downloadingFolderZip) return;

    const triggerDownload = async (pin) => {
      setDownloadingFolderZip(folder.path);
      try {
        await directoriesApi.downloadFolderZip(folder.path, folder.name, pin);
        toast.add({
          type: "success",
          title: "Download started",
          description: `"${folder.name}" is downloading as ZIP.`,
        });
      } catch (err) {
        toast.add({
          type: "error",
          title: "Download failed",
          description: err.message || "Failed to download folder as ZIP.",
        });
      } finally {
        setDownloadingFolderZip(null);
      }
    };

    if (folder.isLocked) {
      setPinModal({
        open: true,
        mode: "verify-open",
        target: folder,
        type: "folder",
        title: `Locked Folder: "${folder.name}"`,
        description: "This folder is locked. Enter the 6-digit PIN to download it.",
        actionLabel: "Verify & Download",
        onSuccessAction: (pin) => {
          triggerDownload(pin);
        },
      });
      return;
    }

    triggerDownload();
  };

  const executeFileAction = (file, actionFn) => {
    if (file.isLocked) {
      setPinModal({
        open: true,
        mode: "verify-open",
        target: file,
        type: "file",
        title: `Locked File: "${file.name}"`,
        description: "This file is locked. Enter the 6-digit PIN to access it.",
        actionLabel: "Confirm & Open",
        onSuccessAction: (pin) => {
          actionFn(pin);
        },
      });
      return;
    }
    actionFn();
  };

  const handlePinConfirm = async (pin) => {
    if (!pinModal.target) return;
    const { mode, target, type, onSuccessAction } = pinModal;

    if (mode === "set-lock") {
      await directoriesApi.lockItem(target.path, type, pin);
      await loadFiles(currentFolder, page, search);
    } else if (mode === "unlock") {
      await directoriesApi.unlockItem(target.path, pin);
      await loadFiles(currentFolder, page, search);
    } else if (mode === "verify-open") {
      await directoriesApi.verifyPin(target.path, pin);
      if (onSuccessAction) {
        onSuccessAction(pin);
      }
    }
  };

  const openFile = async (file, download = false, inline = false, pin = null) => {
    try {
      const ticketUrl = await onGetDownloadUrl(file.path, pin);
      const url = ticketUrl && inline ? `${ticketUrl}${ticketUrl.includes("?") ? "&" : "?"}inline=true` : ticketUrl;
      if (!url) return;
      if (download) window.location.assign(url);
      else window.open(url, "_blank", "noopener,noreferrer");
    } catch (error) {
      console.error("Unable to open file:", error);
    }
  };
  const previewFile = useCallback(
    async (file, pin = null) => {
      try {
        const url = await onGetDownloadUrl(file.path, pin);
        if (url) setPreview({ ...file, url });
      } catch (error) {
        console.error("Unable to preview file:", error);
      }
    },
    [onGetDownloadUrl]
  );
  const previewType = (file) => {
    if (!file || !file.name) return null;
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg"].includes(extension)) return "image";
    if (extension === "pdf") return "pdf";
    if (["doc", "docx", "ppt", "pptx"].includes(extension)) return "office";
    return null;
  };

  const imageFiles = matching.filter((f) => previewType(f) === "image");
  const currentImageIndex = preview
    ? imageFiles.findIndex((f) => f.path === preview.path)
    : -1;

  const navigateImage = useCallback(
    async (direction) => {
      if (!preview || imageFiles.length === 0) return;
      const idx = imageFiles.findIndex((f) => f.path === preview.path);
      if (idx === -1) return;

      const nextIdx = (idx + direction + imageFiles.length) % imageFiles.length;
      const nextFile = imageFiles[nextIdx];

      if (nextFile.isLocked) {
        setPinModal({
          open: true,
          mode: "verify-open",
          target: nextFile,
          type: "file",
          title: `Locked File: "${nextFile.name}"`,
          description: "This file is locked. Enter the 6-digit PIN to view it.",
          actionLabel: "View Image",
          onSuccessAction: (pin) => previewFile(nextFile, pin),
        });
      } else {
        await previewFile(nextFile);
      }
    },
    [preview, imageFiles, previewFile]
  );

  useEffect(() => {
    if (!preview || previewType(preview) !== "image") return;
    const handleKey = (e) => {
      if (e.key === "ArrowRight") navigateImage(1);
      else if (e.key === "ArrowLeft") navigateImage(-1);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [preview, navigateImage]);
  const downloadSelected = async () => {
    if (selectedFilesForActions.length === 0) return;

    // Single file: download directly via ticket (existing behaviour)
    if (selectedFilesForActions.length === 1) {
      const file = selectedFilesForActions[0];
      const url = await onGetDownloadUrl(file.path);
      if (!url) return;
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      return;
    }

    // 2+ files: stream a ZIP archive from the backend
    if (downloadingZip) return;
    setDownloadingZip(true);
    try {
      await directoriesApi.downloadAsZip(
        selectedFilesForActions.map((f) => f.path)
      );
    } catch (err) {
      toast.add({
        type: "error",
        title: "Download failed",
        description: err.message || "Failed to download files as ZIP.",
      });
    } finally {
      setDownloadingZip(false);
    }
  };

  if (!visible) return null;

  return (
    <section className="panel">
      <div className="section-heading">
        <div>
          <h2>
            Storage ({totalFiles} {totalFiles === 1 ? "file" : "files"})
          </h2>
          {activeStorageInfo?.total ? (
            <p className="storage-usage-info text-sm text-muted-foreground mt-0.5">
              {formatStorage(activeStorageInfo.free)} free of {formatStorage(activeStorageInfo.total)}
            </p>
          ) : null}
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
      {renameTarget && (
        <Modal open onClose={() => !renaming && setRenameTarget(null)} className="delete-confirmation-modal" labelledBy="rename-file-title">
          <form onSubmit={async (event) => {
            event.preventDefault();
            const nextName = renameTarget.type === 'folder' ? renameName.trim() : `${renameName.trim()}${renameTarget.extension}`;
            if (!renameName.trim() || nextName === renameTarget.name) return;
            setRenaming(true);
            try {
              if (renameTarget.type === 'folder') {
                const result = await directoriesApi.renameFolder(renameTarget.path, nextName);
                if (currentFolder === renameTarget.path || currentFolder.startsWith(`${renameTarget.path}/`)) {
                  setCurrentFolder(result.folder.path + currentFolder.slice(renameTarget.path.length));
                }
              } else {
                await directoriesApi.renameFile(renameTarget.path, nextName);
              }
              await loadFiles(currentFolder, page, search);
              setRenameTarget(null);
              toast({ title: 'File renamed', description: nextName });
            } catch (error) {
              toast({ title: 'Rename failed', description: error.message || 'Could not rename file.', variant: 'destructive' });
            } finally { setRenaming(false); }
          }}>
            <h2 id="rename-file-title">Rename {renameTarget.type === 'folder' ? 'folder' : 'file'}</h2>
            <p>Rename “{renameTarget.name}”.{renameTarget.type !== 'folder' && ` Its file extension will stay ${renameTarget.extension || 'unchanged'}.`}</p>
            <label className="block my-4">File name
              <Input autoFocus value={renameName} onChange={(event) => setRenameName(event.target.value)} />
            </label>
            <div className="modal-actions">
              <Button type="button" className="secondary-button" disabled={renaming} onClick={() => setRenameTarget(null)}>Cancel</Button>
              <Button type="submit" disabled={renaming || !renameName.trim()}>{renaming ? 'Renaming…' : 'Rename'}</Button>
            </div>
          </form>
        </Modal>
      )}
      <Button type="button" onClick={() => setUploadModalOpen(true)}><Upload size={16} /> Upload files</Button>
      <Modal open={uploadModalOpen} onClose={() => !uploading && setUploadModalOpen(false)} className="movie-upload-modal" labelledBy="storage-upload-title">
        <h2 id="storage-upload-title">Upload Files</h2>
        <p className="upload-location">Uploading to: <strong>/{currentFolder || "Storage"}</strong></p>
        <input ref={fileInputRef} type="file" multiple hidden onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))} />
        <div className={`movie-dropzone ${uploadDragActive ? 'drag-active' : ''}`} role="button" tabIndex={0}
          onClick={() => fileInputRef.current?.click()} onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
          onDragEnter={(e) => { e.preventDefault(); setUploadDragActive(true); }}
          onDragOver={(e) => { e.preventDefault(); setUploadDragActive(true); }}
          onDragLeave={(e) => { e.preventDefault(); setUploadDragActive(false); }}
          onDrop={(e) => { e.preventDefault(); setUploadDragActive(false); setSelectedFiles(Array.from(e.dataTransfer.files || [])); }}>
          <Upload size={40} className="movie-dropzone-icon" />
          <div className="movie-dropzone-text">Click to select files or drag and drop them here</div>
          <div className="movie-dropzone-sub">Multiple files supported</div>
        </div>
        {selectedFiles.length > 0 && <ul className="storage-upload-file-list">{selectedFiles.map((file, index) => <li className="storage-upload-file-item" key={`${file.name}-${index}`}><span className="storage-upload-file-name">{file.name}</span><span className="storage-upload-file-size">{formatFileSize(file.size)}</span><button type="button" disabled={uploading} onClick={() => setSelectedFiles(selectedFiles.filter((_, i) => i !== index))} aria-label={`Remove ${file.name}`}>×</button></li>)}</ul>}
        {uploading && uploadProgress && <div className="movie-progress-wrapper"><div className="movie-progress-bar-bg"><div className="movie-progress-bar-fill" style={{ width: `${uploadProgress.percentage}%` }} /></div><div className="movie-progress-meta">{uploadProgress.percentage}% uploaded</div></div>}
        <div className="modal-actions"><Button type="button" className="secondary-button" disabled={uploading} onClick={() => { setUploadModalOpen(false); setSelectedFiles([]); }}>Cancel</Button><Button type="button" disabled={!selectedFiles.length || uploading} onClick={() => onUpload({ preventDefault() {} })}>{uploading ? 'Uploading…' : 'Start Upload'}</Button></div>
      </Modal>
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
              <ContextMenu key={folder.path}>
                <ContextMenuTrigger
                  render={
                    <button
                      type="button"
                      className="folder-card"
                      onClick={() => handleOpenFolder(folder)}
                    />
                  }
                >
                  <span className="folder-icon">📁</span>
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="folder-name truncate">{folder.name}</span>
                    {folder.uploader && (
                      <span className="text-[11px] text-muted-foreground truncate" title={`Created by ${folder.uploader.name || folder.uploader.username}`}>
                        {folder.uploader.name || folder.uploader.username}
                      </span>
                    )}
                  </div>
                  {folder.isShared && (
                    <span className="folder-share-badge text-blue-500 mr-1" title="Shared folder">
                      <Share2 size={13} />
                    </span>
                  )}
                  {folder.isLocked && (
                    <span className="folder-lock-badge" title="Folder is locked with PIN">
                      <Lock size={14} />
                    </span>
                  )}
                </ContextMenuTrigger>
                <ContextMenuContent className="w-48">
                  <ContextMenuItem
                    onClick={() => {
                      setShareItemTarget({
                        path: folder.path,
                        name: folder.name,
                        type: "folder",
                      });
                    }}
                  >
                    <Share2 size={14} />
                    <span>Share</span>
                  </ContextMenuItem>
                  <ContextMenuItem onClick={() => handleFolderLock(folder)}>
                    {folder.isLocked ? (
                      <>
                        <Unlock size={14} />
                        <span>Unlock folder</span>
                      </>
                    ) : (
                      <>
                        <Lock size={14} />
                        <span>Lock folder</span>
                      </>
                    )}
                  </ContextMenuItem>
                  <ContextMenuItem onClick={() => handleOpenFolder(folder)}>
                    <FolderInput size={14} />
                    <span>Open folder</span>
                  </ContextMenuItem>
              <ContextMenuItem onClick={() => {
                setRenameName(folder.name);
                setRenameTarget({ ...folder, type: 'folder', extension: '' });
              }}>
                <Pencil size={14} />
                <span>Rename folder</span>
              </ContextMenuItem>
                  <ContextMenuItem
                    onClick={() => handleDownloadFolderAsZip(folder)}
                    disabled={downloadingFolderZip === folder.path}
                  >
                    <Download size={14} />
                    <span>
                      {downloadingFolderZip === folder.path ? "Zipping..." : "Download as ZIP"}
                    </span>
                  </ContextMenuItem>
                  <ContextMenuSeparator />
                  <ContextMenuItem
                    variant="destructive"
                    onClick={() => {
                      setDeleteTarget({ type: "folder", folder });
                    }}
                  >
                    <Trash2 size={14} />
                    <span>Delete folder</span>
                  </ContextMenuItem>
                </ContextMenuContent>
              </ContextMenu>
            ))}
          </div>
          {(totalFiles > 0 || search || fileFormat) && (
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
                onClick={() => handleOpenMoveModal(selectedFilesForActions)}
              >
                <FolderInput size={16} /> Move selected
              </Button>
              <Button
                type="button"
                className="secondary-button"
                onClick={downloadSelected}
                disabled={downloadingZip}
              >
                <Download size={16} />{" "}
                {downloadingZip
                  ? "Preparing ZIP…"
                  : selectedFilesForActions.length >= 2
                  ? `Download as ZIP (${selectedFilesForActions.length})`
                  : "Download selected"}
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
                      <div className="flex items-center">
                        {file.isLocked && (
                          <span className="file-lock-badge" title="File is locked with PIN">
                            <Lock size={14} />
                          </span>
                        )}
                        {file.isShared && (
                          <span className="file-share-badge text-blue-500 mr-1" title="Shared file">
                            <Share2 size={13} />
                          </span>
                        )}
                        <a
                          href={file.url}
                          onClick={(event) => {
                            event.preventDefault();
                            executeFileAction(file, (pin) => openFile(file, false, false, pin));
                          }}
                          className="file-link"
                        >
                          {file.name}
                        </a>
                      </div>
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
                        <Button
                          type="button"
                          className="file-action-trigger"
                          aria-label={`Actions for ${file.name}`}
                          data-active={fileActionMenu?.file?.path === file.path}
                          onClick={(e) => handleActionMenuToggle(e, file)}
                        >
                          <MoreVertical size={16} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {fileActionMenu && (
            <div
              ref={fileActionMenuRef}
              className="file-dropdown-menu"
              style={{ left: fileActionMenu.x, top: fileActionMenu.y }}
              onContextMenu={(event) => event.preventDefault()}
            >
              <button type="button" className="file-dropdown-item" onClick={() => {
                const target = fileActionMenu.file;
                setFileActionMenu(null);
                const extension = target.name.includes('.') ? target.name.slice(target.name.lastIndexOf('.')) : '';
                setRenameName(extension ? target.name.slice(0, -extension.length) : target.name);
                setRenameTarget({ ...target, extension });
              }}>
                <Pencil size={15} /> Rename
              </button>
              {isVideoFile(fileActionMenu.file) && (
                <button
                  type="button"
                  className="file-dropdown-item"
                  onClick={() => {
                    const targetFile = fileActionMenu.file;
                    setFileActionMenu(null);
                    executeFileAction(targetFile, (pin) => previewFile(targetFile, pin));
                  }}
                >
                  <Play size={15} /> Play
                </button>
              )}
              {previewType(fileActionMenu.file) === "pdf" && (
                <button
                  type="button"
                  className="file-dropdown-item"
                  onClick={() => {
                    const targetFile = fileActionMenu.file;
                    setFileActionMenu(null);
                    executeFileAction(targetFile, (pin) => openFile(targetFile, false, true, pin));
                  }}
                >
                  <Eye size={15} /> View
                </button>
              )}
              {previewType(fileActionMenu.file) === "image" && (
                <button
                  type="button"
                  className="file-dropdown-item"
                  onClick={() => {
                    const targetFile = fileActionMenu.file;
                    setFileActionMenu(null);
                    executeFileAction(targetFile, (pin) => previewFile(targetFile, pin));
                  }}
                >
                  <Eye size={15} /> View
                </button>
              )}
              {fileActionMenu.file.name.toLowerCase().endsWith(".txt") && (
                <button
                  type="button"
                  className="file-dropdown-item"
                  onClick={() => {
                    const targetFile = fileActionMenu.file;
                    setFileActionMenu(null);
                    executeFileAction(targetFile, () => onOpenTextFile(targetFile));
                  }}
                >
                  <FileText size={15} /> View
                </button>
              )}
              <button
                type="button"
                className="file-dropdown-item"
                onClick={() => {
                  const targetFile = fileActionMenu.file;
                  setFileActionMenu(null);
                  setFileDetails(targetFile);
                }}
              >
                <Info size={15} /> Details
              </button>
              <button
                type="button"
                className="file-dropdown-item"
                onClick={() => {
                  const targetFile = fileActionMenu.file;
                  setFileActionMenu(null);
                  executeFileAction(targetFile, (pin) => openFile(targetFile, true, false, pin));
                }}
              >
                <Download size={15} /> Download
              </button>
              <button
                type="button"
                className="file-dropdown-item"
                onClick={() => {
                  const targetFile = fileActionMenu.file;
                  setFileActionMenu(null);
                  setShareItemTarget({
                    path: targetFile.path,
                    name: targetFile.name,
                    type: "file",
                  });
                }}
              >
                <Share2 size={15} /> Share
              </button>
              <button
                type="button"
                className="file-dropdown-item"
                onClick={() => {
                  const targetFile = fileActionMenu.file;
                  setFileActionMenu(null);
                  handleFileLock(targetFile);
                }}
              >
                {fileActionMenu.file.isLocked ? (
                  <>
                    <Unlock size={15} /> Unlock
                  </>
                ) : (
                  <>
                    <Lock size={15} /> Lock
                  </>
                )}
              </button>
              <button
                type="button"
                className="file-dropdown-item"
                onClick={() => {
                  const targetFile = fileActionMenu.file;
                  setFileActionMenu(null);
                  executeFileAction(targetFile, () => handleOpenMoveModal([targetFile]));
                }}
              >
                <FolderInput size={15} /> Move
              </button>
              <button
                type="button"
                className="file-dropdown-item delete-item"
                onClick={() => {
                  const targetFile = fileActionMenu.file;
                  setFileActionMenu(null);
                  setDeleteTarget({ type: "files", files: [targetFile] });
                }}
              >
                <Trash2 size={15} /> Delete
              </button>
            </div>
          )}
          {totalFiles > 0 && (
            <nav className="file-pagination" aria-label="File pages">
              <div className="file-pagination-limit">
                <span className="file-pagination-limit-label">Per page:</span>
                <Select
                  value={String(activeLimit)}
                  onValueChange={(val) => handleLimitChange(Number(val))}
                >
                  <SelectTrigger className="file-pagination-limit-trigger" aria-label="Files per page">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="file-format-select-content min-w-24">
                    <SelectItem className="file-format-select-item" value="5">5</SelectItem>
                    <SelectItem className="file-format-select-item" value="10">10</SelectItem>
                    <SelectItem className="file-format-select-item" value="20">20</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="file-pagination-controls">
                <Button
                  type="button"
                  className="secondary-button"
                  disabled={page <= 1 || filesLoading}
                  onClick={() => onPageChange(page - 1)}
                >
                  Previous
                </Button>
                <span>
                  Page {page} of {Math.max(1, totalPages)}
                </span>
                <Button
                  type="button"
                  className="secondary-button"
                  disabled={page >= totalPages || filesLoading}
                  onClick={() => onPageChange(page + 1)}
                >
                  Next
                </Button>
              </div>
            </nav>
          )}
          {showNoteModal && textFile && (
            <Modal
              open={Boolean(showNoteModal)}
              onClose={onCloseTextFile}
              className="note-modal"
              labelledBy="view-note-title"
            >
              <div className="section-heading">
                <div>
                  <h2 id="view-note-title">{textFile.name}</h2>
                  {textFile.uploader && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Created by {textFile.uploader.name || textFile.uploader.username}
                    </p>
                  )}
                </div>
                <Button
                  type="button"
                  className="modal-close-button"
                  onClick={onCloseTextFile}
                  aria-label="Close"
                >
                  ×
                </Button>
              </div>
              <div className="edit-switch">
                <Switch
                  id="note-edit-switch"
                  checked={isTextEditing}
                  onCheckedChange={setTextEditing}
                />
                <Label htmlFor="note-edit-switch">
                  {isTextEditing ? "Editing enabled" : "Read only"}
                </Label>
              </div>
              <form onSubmit={onUpdateNote}>
                <label className="note-field">
                  Content
                  <textarea
                    value={textContent}
                    readOnly={!isTextEditing}
                    onChange={(event) => setTextContent(event.target.value)}
                  />
                </label>
                <div className="modal-actions">
                  {isTextEditing && (
                    <Button type="submit" disabled={isTextSaving}>
                      {isTextSaving ? "Saving…" : "Save"}
                    </Button>
                  )}
                  <Button
                    type="button"
                    className="secondary-button"
                    onClick={onCloseTextFile}
                  >
                    Close
                  </Button>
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
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h2 id="file-preview-title" className="text-base font-semibold">{preview.name}</h2>
                  {preview.uploader && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Uploaded by {preview.uploader.name || preview.uploader.username}
                    </p>
                  )}
                </div>
                <Button
                  type="button"
                  className="modal-close-button"
                  onClick={() => setPreview(null)}
                >
                  ×
                </Button>
              </div>
              {isVideoFile(preview) ? (
                <video className="video-preview" controls autoPlay src={preview.url} />
              ) : previewType(preview) === "image" ? (
                <>
                  <div className="image-preview-nav-wrapper">
                    {imageFiles.length > 1 && (
                      <Button
                        type="button"
                        className="image-preview-nav image-preview-nav--prev"
                        aria-label="Previous image"
                        onClick={() => navigateImage(-1)}
                      >
                        <ChevronLeft size={24} />
                      </Button>
                    )}
                    <img className="file-image-preview" src={preview.url} alt={preview.name} />
                    {imageFiles.length > 1 && (
                      <Button
                        type="button"
                        className="image-preview-nav image-preview-nav--next"
                        aria-label="Next image"
                        onClick={() => navigateImage(1)}
                      >
                        <ChevronRight size={24} />
                      </Button>
                    )}
                  </div>
                  {imageFiles.length > 1 && (
                    <p className="image-preview-counter">
                      {currentImageIndex >= 0 ? currentImageIndex + 1 : 1} / {imageFiles.length}
                    </p>
                  )}
                </>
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
          {fileDetails && (
            <Modal
              open={Boolean(fileDetails)}
              onClose={() => setFileDetails(null)}
              className="file-details-modal"
              labelledBy="file-details-title"
            >
              <div className="section-heading">
                <div className="flex items-center gap-2">
                  <Info size={18} className="text-blue-600" />
                  <h2 id="file-details-title" className="text-base font-semibold">
                    File Details
                  </h2>
                </div>
                <Button
                  type="button"
                  className="modal-close-button"
                  onClick={() => setFileDetails(null)}
                  aria-label="Close"
                >
                  ×
                </Button>
              </div>

              <div className="file-details-grid">
                <div className="file-details-row">
                  <span className="file-details-label">File Name</span>
                  <span className="file-details-value font-medium">{fileDetails.name}</span>
                </div>
                <div className="file-details-row">
                  <span className="file-details-label">Type</span>
                  <span className="file-details-value">{formatFileType(fileDetails)}</span>
                </div>
                <div className="file-details-row">
                  <span className="file-details-label">Size</span>
                  <span className="file-details-value">
                    {formatFileSize(fileDetails.size)} ({fileDetails.size?.toLocaleString()} bytes)
                  </span>
                </div>
                <div className="file-details-row">
                  <span className="file-details-label">Location</span>
                  <span className="file-details-value">{fileDetails.path}</span>
                </div>
                <div className="file-details-row">
                  <span className="file-details-label">Uploaded Date</span>
                  <span className="file-details-value">
                    {fileDetails.updated_at ? new Date(fileDetails.updated_at).toLocaleString() : "—"}
                  </span>
                </div>
                <div className="file-details-row">
                  <span className="file-details-label">Uploaded By</span>
                  <span className="file-details-value">
                    {fileDetails.uploader ? (fileDetails.uploader.name || fileDetails.uploader.username) : "—"}
                  </span>
                </div>
                <div className="file-details-row">
                  <span className="file-details-label">Security</span>
                  <span className="file-details-value">
                    {fileDetails.isLocked ? "Locked with PIN" : "Unlocked"}
                  </span>
                </div>
              </div>

              <div className="modal-actions">
                <Button
                  type="button"
                  className="secondary-button"
                  onClick={() => setFileDetails(null)}
                >
                  Close
                </Button>
              </div>
            </Modal>
          )}
        </>
      )}
      <PinModal
        open={pinModal.open}
        onClose={() => setPinModal((prev) => ({ ...prev, open: false }))}
        title={pinModal.title}
        description={pinModal.description}
        actionLabel={pinModal.actionLabel}
        onConfirm={handlePinConfirm}
      />
      {moveTarget && (
        <Modal
          open
          onClose={() => !isMoving && setMoveTarget(null)}
          className="move-modal"
          labelledBy="move-modal-title"
        >
          <div className="flex h-full min-h-0 flex-col">
            <h2 id="move-modal-title" className="text-xl font-semibold mb-1">
              Move {moveTarget.files.length === 1 ? `"${moveTarget.files[0].name}"` : `${moveTarget.files.length} files`}
            </h2>
            <p className="text-sm text-muted-foreground mb-3">
              Select a destination folder:
            </p>

            {loadingFolders ? (
              <p className="text-sm text-muted-foreground my-6 text-center">Loading available folders...</p>
            ) : (
              <div className="folder-picker-list">
                {availableFolders.map((f) => {
                  const isCurrent = f.path === currentFolder;
                  const isSelected = selectedDestination?.path === f.path;
                  return (
                    <button
                      key={f.path}
                      type="button"
                      disabled={isCurrent}
                      onClick={() => setSelectedDestination(f)}
                      className={`folder-picker-item ${isSelected ? "selected" : ""}`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span>{f.isRoot ? "🏠" : "📁"}</span>
                        <span className="truncate">{f.isRoot ? "Storage (Root)" : f.path}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 ml-2">
                        {isCurrent && (
                          <span className={`text-xs ${isSelected ? "text-blue-100" : "text-muted-foreground"}`}>(Current)</span>
                        )}
                        {f.isLocked && (
                          <span title="Folder is locked">
                            <Lock size={13} className={isSelected ? "text-blue-100" : "opacity-70"} />
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="modal-actions mt-4 flex justify-end gap-2">
              <Button
                type="button"
                className="secondary-button"
                disabled={isMoving}
                onClick={() => setMoveTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={!selectedDestination || isMoving || selectedDestination.path === currentFolder}
                onClick={handleConfirmMove}
              >
                {isMoving ? "Moving..." : "Move"}
              </Button>
            </div>
          </div>
        </Modal>
      )}
      {moveFeedback && (
        <FeedbackPrompt
          type={moveFeedback.type}
          message={moveFeedback.message}
          onClose={() => setMoveFeedback(null)}
        />
      )}
      {shareItemTarget && (
        <ShareModal
          open={Boolean(shareItemTarget)}
          onClose={() => setShareItemTarget(null)}
          item={shareItemTarget}
          currentUser={currentUser}
          onShareUpdated={() => loadFiles(currentFolder, page, search)}
        />
      )}
    </section>
  );
}
