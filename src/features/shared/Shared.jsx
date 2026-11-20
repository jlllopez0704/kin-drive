import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  FolderInput,
  Globe,
  Info,
  Lock,
  MoreVertical,
  Play,
  RefreshCw,
  Share2,
  Unlock,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { PinModal } from "@/components/ui/PinModal";
import { ShareModal } from "@/components/ui/ShareModal";
import { toast } from "@/components/ui/toast";
import { directoriesApi } from "@/features/directories/api";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

function formatFileSize(bytes) {
  if (!bytes || isNaN(bytes)) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  const gb = mb / 1024;
  return `${gb.toFixed(2)} GB`;
}

function formatFileType(file) {
  if (file.type) return file.type;
  const ext = file.name?.split(".").pop();
  return ext && ext !== file.name ? ext.toUpperCase() : "FILE";
}

function isVideoFile(file) {
  if (!file?.name) return false;
  const ext = file.name.split(".").pop()?.toLowerCase();
  return ["mp4", "webm", "ogg", "mov", "m4v", "avi", "mkv"].includes(ext);
}

function previewType(file) {
  if (!file || !file.name) return null;
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "heic"].includes(extension)) return "image";
  if (extension === "pdf") return "pdf";
  if (["doc", "docx", "ppt", "pptx"].includes(extension)) return "office";
  return null;
}

const formatExtensions = {
  image: ["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "heic"],
  pdf: ["pdf"],
  word: ["doc", "docx", "rtf"],
  powerpoint: ["ppt", "pptx"],
  video: ["mp4", "webm", "ogg", "mov", "m4v", "avi", "mkv"],
};

export default function Shared({
  visible = true,
  currentUser,
  onCountChange,
  onGetDownloadUrl,
}) {
  const [folders, setFolders] = useState([]);
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [currentFolder, setCurrentFolder] = useState("");
  const [filter, setFilter] = useState("all"); // 'all', 'with_me', 'by_me'
  const [search, setSearch] = useState("");
  const [fileFormat, setFileFormat] = useState("");
  const [fileSizeOrder, setFileSizeOrder] = useState("recent");
  const [selectedFilesByPath, setSelectedFilesByPath] = useState({});
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [downloadingFolderZip, setDownloadingFolderZip] = useState(null);

  const [shareItemTarget, setShareItemTarget] = useState(null);
  const [fileActionMenu, setFileActionMenu] = useState(null);
  const fileActionMenuRef = useRef(null);
  const [preview, setPreview] = useState(null);
  const [fileDetails, setFileDetails] = useState(null);

  const [pinModal, setPinModal] = useState({
    open: false,
    mode: "verify-open",
    target: null,
    type: "folder",
    title: "",
    description: "",
    actionLabel: "Unlock",
    onSuccessAction: null,
  });

  const loadShared = useCallback(
    async (folderPath = currentFolder, activeFilter = filter, query = search) => {
      setLoading(true);
      try {
        const data = await directoriesApi.getShared(folderPath, activeFilter, query);
        setFolders(data.folders || []);
        setFiles(data.files || []);
        setSelectedFilesByPath({});
        if (!folderPath && activeFilter === "all" && typeof data.total === "number") {
          onCountChange?.(data.total);
        }
      } catch (err) {
        console.error("Failed to load shared items:", err);
        toast.add({
          type: "error",
          title: "Loading failed",
          description: err.message || "Failed to load shared files and folders.",
        });
      } finally {
        setLoading(false);
      }
    },
    [currentFolder, filter, search, onCountChange]
  );

  useEffect(() => {
    if (visible) {
      const timer = setTimeout(() => {
        loadShared(currentFolder, filter, search);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [visible, currentFolder, filter, search, loadShared]);

  // Dismiss dropdown menu on click outside, scroll, or escape
  useEffect(() => {
    if (!fileActionMenu) return undefined;

    const dismiss = (event) => {
      if (event.type === "keydown" && event.key !== "Escape") return;
      if (
        event.type === "pointerdown" &&
        fileActionMenuRef.current?.contains(event.target)
      ) {
        return;
      }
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

  const handlePinConfirm = async (pin) => {
    if (!pinModal.target) return;
    const { mode, target, type, onSuccessAction } = pinModal;

    try {
      if (mode === "set-lock") {
        await directoriesApi.lockItem(target.path, type, pin);
        toast.add({
          type: "success",
          title: "Locked",
          description: `"${target.name}" has been locked.`,
        });
        await loadShared(currentFolder, filter, search);
      } else if (mode === "unlock") {
        await directoriesApi.unlockItem(target.path, pin);
        toast.add({
          type: "success",
          title: "Unlocked",
          description: `"${target.name}" has been unlocked.`,
        });
        await loadShared(currentFolder, filter, search);
      } else if (mode === "verify-open") {
        await directoriesApi.verifyPin(target.path, pin);
        if (onSuccessAction) {
          onSuccessAction(pin);
        }
      }
    } catch (err) {
      toast.add({
        type: "error",
        title: "PIN verification failed",
        description: err.message || "Failed to process PIN action.",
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
        },
      });
      return;
    }
    setCurrentFolder(folder.path);
  };

  const handleDownloadFolderAsZip = (folder) => {
    if (downloadingFolderZip) return;

    const triggerDownload = async (pin) => {
      setDownloadingFolderZip(folder.path);
      try {
        await directoriesApi.downloadFolderZip(folder.path, pin);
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

  const openFile = async (file, download = false, inline = false, pin = null) => {
    try {
      const ticketUrl = await onGetDownloadUrl(file.path, pin);
      const url =
        ticketUrl && inline
          ? `${ticketUrl}${ticketUrl.includes("?") ? "&" : "?"}inline=true`
          : ticketUrl;
      if (!url) return;
      if (download) {
        const link = document.createElement("a");
        link.href = url;
        link.download = file.name;
        document.body.appendChild(link);
        link.click();
        link.remove();
      } else {
        window.open(url, "_blank", "noopener,noreferrer");
      }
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

  // Filter & sort files
  const displayedFiles = useMemo(() => {
    return files
      .filter((file) => {
        if (!fileFormat || fileFormat === "all") return true;
        const ext = file.name?.split(".").pop()?.toLowerCase();
        if (fileFormat === "other") {
          return !Object.values(formatExtensions).flat().includes(ext);
        }
        return formatExtensions[fileFormat]?.includes(ext) ?? true;
      })
      .sort((a, b) => {
        if (fileSizeOrder === "largest") return (b.size || 0) - (a.size || 0);
        if (fileSizeOrder === "smallest") return (a.size || 0) - (b.size || 0);
        return 0;
      });
  }, [files, fileFormat, fileSizeOrder]);

  const imageFiles = useMemo(
    () => displayedFiles.filter((f) => previewType(f) === "image"),
    [displayedFiles]
  );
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

  // Bulk selection handling
  const selectedFilesForActions = Object.values(selectedFilesByPath);
  const allVisibleSelected =
    displayedFiles.length > 0 &&
    displayedFiles.every((file) => selectedFilesByPath[file.path]);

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
        ? Object.fromEntries(
            Object.entries(selected).filter(
              ([filePath]) => !displayedFiles.some((file) => file.path === filePath)
            )
          )
        : {
            ...selected,
            ...Object.fromEntries(displayedFiles.map((file) => [file.path, file])),
          }
    );

  const downloadSelected = async () => {
    if (selectedFilesForActions.length === 0) return;

    if (selectedFilesForActions.length === 1) {
      const file = selectedFilesForActions[0];
      executeFileAction(file, async (pin) => {
        const url = await onGetDownloadUrl(file.path, pin);
        if (!url) return;
        const link = document.createElement("a");
        link.href = url;
        link.download = file.name;
        document.body.appendChild(link);
        link.click();
        link.remove();
      });
      return;
    }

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

  const breadcrumbSegments = currentFolder.split("/").filter(Boolean);

  if (!visible) return null;

  return (
    <section className="panel">
      {/* Top Header */}
      <div className="section-heading flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2>
            Shared Items ({folders.length + files.length})
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Files and folders shared across family members
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Filter Pills */}
          <div className="flex bg-muted/60 p-1 rounded-lg text-xs font-medium">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`px-3 py-1.5 mx-1 rounded-md transition-all ${
                filter === "all"
                  ? "bg-background text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setFilter("with_me")}
              className={`px-3 py-1.5 mx-1 rounded-md transition-all ${
                filter === "with_me"
                  ? "bg-background text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Shared with me
            </button>
            <button
              type="button"
              onClick={() => setFilter("by_me")}
              className={`px-3 py-1.5 mx-1 rounded-md transition-all ${
                filter === "by_me"
                  ? "bg-background text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Shared by me
            </button>
          </div>

          <Button
            type="button"
            className="secondary-button"
            onClick={() => loadShared(currentFolder, filter, search)}
            title="Refresh shared items"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </Button>
        </div>
      </div>

      {/* Breadcrumb Navigation when inside a subfolder */}
      {currentFolder && (
        <nav className="storage-breadcrumbs mt-2 flex items-center gap-1.5 text-sm">
          <button
            type="button"
            onClick={() => setCurrentFolder("")}
            className="breadcrumb-button font-medium text-primary hover:underline"
          >
            Shared
          </button>
          {breadcrumbSegments.map((segment, index) => {
            const subPath = breadcrumbSegments.slice(0, index + 1).join("/");
            const isLast = index === breadcrumbSegments.length - 1;
            return (
              <span key={subPath} className="flex items-center gap-1.5">
                <ChevronRight size={14} className="text-muted-foreground" />
                {isLast ? (
                  <span className="font-semibold text-foreground">{segment}</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCurrentFolder(subPath)}
                    className="breadcrumb-button text-primary hover:underline"
                  >
                    {segment}
                  </button>
                )}
              </span>
            );
          })}
        </nav>
      )}

      {loading ? (
        <p className="empty-state">Loading shared storage...</p>
      ) : folders.length === 0 && files.length === 0 ? (
        <div className="empty-state py-12 flex flex-col items-center justify-center text-center">
          <div className="h-16 w-16 mb-4 flex items-center justify-center rounded-2xl bg-muted/80 text-muted-foreground">
            <Users size={32} />
          </div>
          <h3 className="text-lg font-semibold">No shared items found</h3>
          <p className="text-sm text-muted-foreground max-w-sm mt-1">
            {search
              ? `No shared items match "${search}".`
              : filter === "by_me"
              ? "You haven't shared any files or folders yet."
              : "When family members share files or folders with you, they will appear here."}
          </p>
        </div>
      ) : (
        <>
          {/* Folders Section with same .folder-grid and .folder-card */}
          {folders.length > 0 && (
            <div className="mb-6">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                Shared Folders ({folders.length})
              </h3>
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
                        {folder.sharedBy ? (
                          <span
                            className="text-[11px] text-muted-foreground truncate"
                            title={`Shared by ${folder.sharedBy.name || folder.sharedBy.username}`}
                          >
                            Shared by {folder.sharedBy.name || folder.sharedBy.username}
                          </span>
                        ) : folder.uploader ? (
                          <span
                            className="text-[11px] text-muted-foreground truncate"
                            title={`Created by ${folder.uploader.name || folder.uploader.username}`}
                          >
                            Created by {folder.uploader.name || folder.uploader.username}
                          </span>
                        ) : null}
                      </div>
                      <span
                        className="folder-share-badge text-blue-500 mr-1"
                        title={folder.sharedWithAll ? "Family-wide folder" : "Shared folder"}
                      >
                        {folder.sharedWithAll ? <Globe size={13} /> : <Share2 size={13} />}
                      </span>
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
                      <ContextMenuItem
                        onClick={() => handleDownloadFolderAsZip(folder)}
                        disabled={downloadingFolderZip === folder.path}
                      >
                        <Download size={14} />
                        <span>
                          {downloadingFolderZip === folder.path ? "Zipping..." : "Download as ZIP"}
                        </span>
                      </ContextMenuItem>
                    </ContextMenuContent>
                  </ContextMenu>
                ))}
              </div>
            </div>
          )}

          {/* File Table Filters & Sorters (Identical to Storage Section) */}
          {(files.length > 0 || search || fileFormat) && (
            <div className="file-table-filters mt-4">
              <Input
                className="file-name-search-input"
                type="search"
                value={search}
                placeholder="Search file name"
                onChange={(e) => setSearch(e.target.value)}
              />
              <Select
                value={fileFormat || "all"}
                onValueChange={(value) => setFileFormat(value === "all" ? "" : value)}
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
              <Select value={fileSizeOrder} onValueChange={setFileSizeOrder}>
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

          {/* Bulk File Actions Bar */}
          {selectedFilesForActions.length > 0 && (
            <div className="bulk-file-actions">
              <span>{selectedFilesForActions.length} selected</span>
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
            </div>
          )}

          {/* Files Section with same .table-wrapper and <table> */}
          {displayedFiles.length > 0 && (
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
                    <th>Shared By</th>
                    <th>Uploaded</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedFiles.map((file) => (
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
                            <span
                              className="file-lock-badge"
                              title="File is locked with PIN"
                            >
                              <Lock size={14} />
                            </span>
                          )}
                          <span
                            className="file-share-badge text-blue-500 mr-1.5"
                            title={file.sharedWithAll ? "Family-wide share" : "Shared file"}
                          >
                            {file.sharedWithAll ? <Globe size={13} /> : <Share2 size={13} />}
                          </span>
                          <a
                            href={file.url}
                            onClick={(e) => {
                              e.preventDefault();
                              executeFileAction(file, (pin) => openFile(file, false, false, pin));
                            }}
                            className="file-link font-medium"
                          >
                            {file.name}
                          </a>
                        </div>
                      </td>
                      <td>{formatFileType(file)}</td>
                      <td>{formatFileSize(file.size)}</td>
                      <td>
                        <span
                          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
                          title={
                            file.sharedBy?.name ||
                            file.sharedBy?.username ||
                            file.uploader?.name ||
                            file.uploader?.username ||
                            "Family"
                          }
                        >
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-[10px]">
                            {(
                              file.sharedBy?.name ||
                              file.sharedBy?.username ||
                              file.uploader?.name ||
                              file.uploader?.username ||
                              "F"
                            )[0].toUpperCase()}
                          </span>
                          <span>
                            {file.sharedBy?.name ||
                              file.sharedBy?.username ||
                              file.uploader?.name ||
                              file.uploader?.username ||
                              "Family Member"}
                          </span>
                        </span>
                      </td>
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
          )}

          {/* Pop action menu for file row (Identical to Storage) */}
          {fileActionMenu && (
            <div
              ref={fileActionMenuRef}
              className="file-dropdown-menu"
              style={{ left: fileActionMenu.x, top: fileActionMenu.y }}
              onContextMenu={(e) => e.preventDefault()}
            >
              {isVideoFile(fileActionMenu.file) && (
                <button
                  type="button"
                  className="file-dropdown-item"
                  onClick={() => {
                    const target = fileActionMenu.file;
                    setFileActionMenu(null);
                    executeFileAction(target, (pin) => previewFile(target, pin));
                  }}
                >
                  <Play size={15} /> Play
                </button>
              )}
              {previewType(fileActionMenu.file) === "image" && (
                <button
                  type="button"
                  className="file-dropdown-item"
                  onClick={() => {
                    const target = fileActionMenu.file;
                    setFileActionMenu(null);
                    executeFileAction(target, (pin) => previewFile(target, pin));
                  }}
                >
                  <Eye size={15} /> View Image
                </button>
              )}
              {previewType(fileActionMenu.file) === "pdf" && (
                <button
                  type="button"
                  className="file-dropdown-item"
                  onClick={() => {
                    const target = fileActionMenu.file;
                    setFileActionMenu(null);
                    executeFileAction(target, (pin) => openFile(target, false, true, pin));
                  }}
                >
                  <Eye size={15} /> View PDF
                </button>
              )}
              {previewType(fileActionMenu.file) === "office" && (
                <button
                  type="button"
                  className="file-dropdown-item"
                  onClick={() => {
                    const target = fileActionMenu.file;
                    setFileActionMenu(null);
                    executeFileAction(target, (pin) => previewFile(target, pin));
                  }}
                >
                  <Eye size={15} /> View Document
                </button>
              )}
              {fileActionMenu.file.name.toLowerCase().endsWith(".txt") && (
                <button
                  type="button"
                  className="file-dropdown-item"
                  onClick={() => {
                    const target = fileActionMenu.file;
                    setFileActionMenu(null);
                    executeFileAction(target, (pin) => openFile(target, false, true, pin));
                  }}
                >
                  <FileText size={15} /> View Text
                </button>
              )}
              <button
                type="button"
                className="file-dropdown-item"
                onClick={() => {
                  const target = fileActionMenu.file;
                  setFileActionMenu(null);
                  setFileDetails(target);
                }}
              >
                <Info size={15} /> Details
              </button>
              <button
                type="button"
                className="file-dropdown-item"
                onClick={() => {
                  const target = fileActionMenu.file;
                  setFileActionMenu(null);
                  executeFileAction(target, (pin) => openFile(target, true, false, pin));
                }}
              >
                <Download size={15} /> Download
              </button>
              <button
                type="button"
                className="file-dropdown-item"
                onClick={() => {
                  const target = fileActionMenu.file;
                  setFileActionMenu(null);
                  setShareItemTarget({
                    path: target.path,
                    name: target.name,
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
                  const target = fileActionMenu.file;
                  setFileActionMenu(null);
                  handleFileLock(target);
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
            </div>
          )}
        </>
      )}

      {/* Share Modal */}
      {shareItemTarget && (
        <ShareModal
          open={Boolean(shareItemTarget)}
          onClose={() => setShareItemTarget(null)}
          item={shareItemTarget}
          currentUser={currentUser}
          onShareUpdated={() => loadShared(currentFolder, filter, search)}
        />
      )}

      {/* Pin Modal for Lock/Unlock & Verification */}
      {pinModal.open && (
        <PinModal
          open={pinModal.open}
          onClose={() => setPinModal((prev) => ({ ...prev, open: false }))}
          title={pinModal.title}
          description={pinModal.description}
          actionLabel={pinModal.actionLabel}
          onConfirm={handlePinConfirm}
        />
      )}

      {/* Preview Modal with Image Carousel & Office View (Same as Storage) */}
      {preview && (
        <Modal
          open={Boolean(preview)}
          onClose={() => setPreview(null)}
          className="file-preview-modal"
          labelledBy="preview-file-title"
        >
          <div className="section-heading">
            <div className="flex items-center gap-2">
              <Eye size={18} className="text-blue-600" />
              <h2 id="preview-file-title" className="text-base font-semibold">
                {preview.name}
              </h2>
            </div>
            <Button
              type="button"
              className="modal-close-button"
              onClick={() => setPreview(null)}
              aria-label="Close"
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
            <iframe
              className="file-document-preview"
              title={`Preview of ${preview.name}`}
              src={preview.url}
            />
          )}
        </Modal>
      )}

      {/* File Details Modal (Identical styling to Storage) */}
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
              <span className="file-details-label">Shared By</span>
              <span className="file-details-value">
                {fileDetails.sharedBy
                  ? fileDetails.sharedBy.name || fileDetails.sharedBy.username
                  : fileDetails.uploader
                  ? fileDetails.uploader.name || fileDetails.uploader.username
                  : "Family Member"}
              </span>
            </div>
            <div className="file-details-row">
              <span className="file-details-label">Modified Date</span>
              <span className="file-details-value">
                {fileDetails.updated_at
                  ? new Date(fileDetails.updated_at).toLocaleString()
                  : "—"}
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
    </section>
  );
}
