import { useEffect, useState } from "react";
import { Modal } from "./modal";
import { Button } from "./button";
import { Switch } from "./switch";
import { Label } from "./label";
import { toast } from "./toast";
import { directoriesApi } from "@/features/directories/api";
import { usersApi } from "@/features/users/api";
import {
  Share2,
  Globe,
  Trash2,
  Copy,
  Check,
  X,
  Folder,
  FileText,
  Loader2,
} from "lucide-react";

export function ShareModal({
  open,
  onClose,
  item,
  currentUser,
  onShareUpdated,
}) {
  const [loading, setLoading] = useState(false);
  const [shareInfo, setShareInfo] = useState(null);
  const [users, setUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [permission] = useState("view");
  const [actionLoading, setActionLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const isFolder = item?.type === "folder";
  const itemPath = item?.path || "";
  const itemName = item?.name || itemPath.split("/").pop() || "Item";

  useEffect(() => {
    if (!open || !itemPath) return;

    let isMounted = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError("");
    }, 0);

    Promise.all([
      directoriesApi.getShareInfo(itemPath).catch((err) => {
        console.error("Failed to load share info:", err);
        return null;
      }),
      usersApi.list().catch((err) => {
        console.error("Failed to load users:", err);
        return [];
      }),
    ]).then(([info, userList]) => {
      if (!isMounted) return;
      if (info) {
        setShareInfo(info);
      }
      if (Array.isArray(userList)) {
        setUsers(userList);
      }
      setLoading(false);
    });

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [open, itemPath]);

  const refreshShareInfo = async () => {
    try {
      const info = await directoriesApi.getShareInfo(itemPath);
      setShareInfo(info);
      onShareUpdated?.();
    } catch (err) {
      console.error("Failed to refresh share info:", err);
    }
  };

  const handleToggleShareAll = async (checked) => {
    setActionLoading(true);
    setError("");
    try {
      if (checked) {
        await directoriesApi.shareItem(itemPath, isFolder ? "folder" : "file", "all", permission);
        toast.add({
          type: "success",
          title: "Shared with family",
          description: `"${itemName}" is now visible to all family members.`,
        });
      } else {
        await directoriesApi.removeShare(itemPath, { shareWith: "all" });
        toast.add({
          type: "info",
          title: "Sharing removed",
          description: `Family-wide sharing turned off for "${itemName}".`,
        });
      }
      await refreshShareInfo();
    } catch (err) {
      setError(err.message || "Failed to update family sharing.");
      toast.add({
        type: "error",
        title: "Action failed",
        description: err.message || "Failed to update family sharing.",
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleShareWithUser = async (e) => {
    e.preventDefault();
    if (!selectedUserId) return;

    setActionLoading(true);
    setError("");
    try {
      await directoriesApi.shareItem(
        itemPath,
        isFolder ? "folder" : "file",
        Number(selectedUserId),
        permission
      );
      const targetUser = users.find((u) => String(u.id) === String(selectedUserId));
      toast.add({
        type: "success",
        title: "Shared successfully",
        description: `Shared "${itemName}" with ${targetUser?.name || targetUser?.username || "user"}.`,
      });
      setSelectedUserId("");
      await refreshShareInfo();
    } catch (err) {
      setError(err.message || "Failed to share with user.");
      toast.add({
        type: "error",
        title: "Share failed",
        description: err.message || "Failed to share with user.",
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleRemoveUserShare = async (userId, userName) => {
    setActionLoading(true);
    setError("");
    try {
      await directoriesApi.removeShare(itemPath, { shareWith: userId });
      toast.add({
        type: "info",
        title: "Access revoked",
        description: `Removed access for ${userName || "user"}.`,
      });
      await refreshShareInfo();
    } catch (err) {
      setError(err.message || "Failed to remove user share.");
      toast.add({
        type: "error",
        title: "Action failed",
        description: err.message || "Failed to remove user share.",
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleCopyLink = () => {
    const url = `${window.location.origin}/?tab=shared&path=${encodeURIComponent(itemPath)}`;
    navigator.clipboard.writeText(url).then(
      () => {
        setCopied(true);
        toast.add({
          type: "success",
          title: "Link copied",
          description: "Shared link copied to clipboard.",
        });
        setTimeout(() => setCopied(false), 2000);
      },
      () => {
        // Fallback: copy path
        navigator.clipboard.writeText(itemPath);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    );
  };

  if (!open) return null;

  const currentSharedUserIds = new Set(
    (shareInfo?.shares || []).map((s) => String(s.userId))
  );

  const availableUsers = users.filter(
    (u) =>
      String(u.id) !== String(currentUser?.id) &&
      String(u.id) !== String(shareInfo?.owner?.id) &&
      !currentSharedUserIds.has(String(u.id))
  );

  const isOwner = shareInfo?.isOwner ?? true;

  return (
    <Modal open={open} onClose={onClose} className="share-modal-dialog max-w-lg w-full">
      <div className="share-modal-container p-6 flex flex-col gap-5">
        {/* Header */}
        <div className="share-modal-header flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="share-modal-icon-badge flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
              {isFolder ? <Folder size={22} /> : <FileText size={22} />}
            </div>
            <div>
              <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                Share {isFolder ? "Folder" : "File"}
              </h2>
              <p className="text-xs text-muted-foreground truncate max-w-xs sm:max-w-sm" title={itemPath}>
                {itemName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground transition-colors p-1"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="rounded-md bg-destructive/10 text-destructive text-xs p-3">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-8 flex flex-col items-center justify-center gap-2 text-muted-foreground">
            <Loader2 className="animate-spin" size={24} />
            <span className="text-sm">Loading share settings...</span>
          </div>
        ) : (
          <>
            {/* Share with all family toggle */}
            <div className="rounded-xl border border-border/80 bg-muted/40 p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  <Globe size={18} />
                </div>
                <div>
                  <Label htmlFor="share-all-switch" className="text-sm font-medium cursor-pointer">
                    Family-wide Sharing
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Anyone in your family space can view and download this {isFolder ? "folder" : "file"}.
                  </p>
                </div>
              </div>
              <Switch
                id="share-all-switch"
                checked={Boolean(shareInfo?.sharedWithAll)}
                onCheckedChange={handleToggleShareAll}
                disabled={actionLoading || !isOwner}
              />
            </div>

            {/* Share with specific member form */}
            {isOwner && (
              <form onSubmit={handleShareWithUser} className="flex flex-col gap-2">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Share with a family member
                </Label>
                <div className="flex gap-2">
                  <select
                    className="flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    disabled={actionLoading || availableUsers.length === 0}
                  >
                    <option value="">
                      {availableUsers.length === 0
                        ? "All members have access"
                        : "Select family member..."}
                    </option>
                    {availableUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name ? `${u.name} (@${u.username})` : `@${u.username}`}
                      </option>
                    ))}
                  </select>
                  <Button
                    type="submit"
                    disabled={!selectedUserId || actionLoading}
                    className="shrink-0"
                  >
                    <Share2 size={15} />
                    <span>Share</span>
                  </Button>
                </div>
              </form>
            )}

            {/* People with access list */}
            <div className="flex flex-col gap-2">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                People with access
              </Label>
              <div className="rounded-xl border border-border/80 divide-y divide-border/60 overflow-hidden bg-card text-card-foreground">
                {/* Owner entry */}
                <div className="flex items-center justify-between p-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary font-semibold text-xs">
                      {(shareInfo?.owner?.name || shareInfo?.owner?.username || "A")[0].toUpperCase()}
                    </div>
                    <div className="flex flex-col">
                      <span className="text-sm font-medium">
                        {shareInfo?.owner?.name || shareInfo?.owner?.username || "Owner"}
                        {shareInfo?.owner?.id === currentUser?.id ? " (You)" : ""}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        @{shareInfo?.owner?.username || "admin"}
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-medium px-2 py-1 rounded bg-muted text-muted-foreground">
                    Owner
                  </span>
                </div>

                {/* Family-wide indicator if active */}
                {shareInfo?.sharedWithAll && (
                  <div className="flex items-center justify-between p-3 bg-emerald-500/5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 text-xs font-bold">
                        👥
                      </div>
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">All Family Members</span>
                        <span className="text-xs text-muted-foreground">Entire family has access</span>
                      </div>
                    </div>
                    {isOwner ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleToggleShareAll(false)}
                        disabled={actionLoading}
                        className="text-xs text-muted-foreground hover:text-destructive h-8"
                      >
                        Remove
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">Can view</span>
                    )}
                  </div>
                )}

                {/* Individual shares */}
                {shareInfo?.shares?.map((share) => (
                  <div key={share.id} className="flex items-center justify-between p-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 font-semibold text-xs">
                        {(share.name || share.username || "U")[0].toUpperCase()}
                      </div>
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">
                          {share.name || share.username}
                          {share.userId === currentUser?.id ? " (You)" : ""}
                        </span>
                        <span className="text-xs text-muted-foreground">@{share.username}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">Can view</span>
                      {isOwner && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveUserShare(share.userId, share.name || share.username)}
                          disabled={actionLoading}
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          title="Remove access"
                        >
                          <Trash2 size={14} />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}

                {!shareInfo?.sharedWithAll && (!shareInfo?.shares || shareInfo.shares.length === 0) && (
                  <div className="p-3 text-center text-xs text-muted-foreground">
                    Only the owner currently has access.
                  </div>
                )}
              </div>
            </div>

            {/* Footer with copy link & close */}
            <div className="pt-2 flex items-center justify-between border-t border-border/80">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyLink}
                className="gap-2 text-xs"
              >
                {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                <span>{copied ? "Copied!" : "Copy Link"}</span>
              </Button>

              <Button type="button" onClick={onClose} size="sm">
                Done
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

export default ShareModal;
