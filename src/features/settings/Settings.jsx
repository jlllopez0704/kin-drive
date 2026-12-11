import { useRef, useState } from "react";
import {
  Sun,
  Moon,
  Monitor,
  Upload,
  RotateCcw,
  Check,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";

/**
 * Compresses and resizes an image file using an offscreen canvas.
 * Keeps aspect ratio with maximum width/height of maxDimension.
 */
function compressImage(file, maxDimension = 1920, quality = 0.88) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image format."));
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        resolve(dataUrl);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function Settings({
  visible = true,
  theme = "system",
  onThemeChange,
  customBackground,
  onApplyBackground,
  onResetBackground,
  defaultBackground,
  homeTitle = "Lopez Family",
  homeDescription = "A private space to keep your people close and your family’s memories within reach.",
  defaultHomeTitle = "Lopez Family",
  defaultHomeDescription = "A private space to keep your people close and your family’s memories within reach.",
  onSaveHomeCaption,
  onResetHomeCaption,
}) {
  const fileInputRef = useRef(null);
  const [stagedBackground, setStagedBackground] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(homeTitle);
  const [draftDescription, setDraftDescription] = useState(homeDescription);

  if (!visible) return null;

  const isCaptionDirty =
    draftTitle.trim() !== homeTitle.trim() ||
    draftDescription.trim() !== homeDescription.trim();
  const isCaptionCustomized =
    homeTitle !== defaultHomeTitle || homeDescription !== defaultHomeDescription;

  const currentDisplayImage = stagedBackground || customBackground || defaultBackground;

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.add({
        type: "error",
        title: "Invalid file type",
        description: "Please select an image file (PNG, JPG, or WebP).",
      });
      return;
    }

    try {
      setProcessing(true);
      const optimizedDataUrl = await compressImage(file, 1920, 0.88);
      setStagedBackground(optimizedDataUrl);
      toast.add({
        type: "info",
        title: "Preview ready",
        description: "Review your custom wallpaper below. Click Apply to save.",
      });
    } catch (err) {
      toast.add({
        type: "error",
        title: "Failed to process image",
        description: err.message,
      });
    } finally {
      setProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleApply = () => {
    if (!stagedBackground) return;
    try {
      onApplyBackground(stagedBackground);
      setStagedBackground(null);
      if (isCaptionDirty && onSaveHomeCaption) {
        onSaveHomeCaption({ title: draftTitle, description: draftDescription });
      }
      toast.add({
        type: "success",
        title: "Wallpaper updated",
        description: "Your new custom background has been applied successfully.",
      });
    } catch {
      toast.add({
        type: "error",
        title: "Storage error",
        description: "Could not save wallpaper. Storage quota may be exceeded.",
      });
    }
  };

  const handleCancel = () => {
    setStagedBackground(null);
  };

  const handleReset = () => {
    setStagedBackground(null);
    onResetBackground();
    toast.add({
      type: "info",
      title: "Wallpaper reset",
      description: "Default KinDrive family wallpaper has been restored.",
    });
  };

  const handleSaveCaption = (e) => {
    e.preventDefault();
    if (!onSaveHomeCaption) return;
    const nextTitle = draftTitle.trim() || defaultHomeTitle;
    const nextDescription = draftDescription.trim() || defaultHomeDescription;
    onSaveHomeCaption({ title: nextTitle, description: nextDescription });
    setDraftTitle(nextTitle);
    setDraftDescription(nextDescription);
    toast.add({
      type: "success",
      title: "Home caption updated",
      description: "Your home page title and description have been saved.",
    });
  };

  const handleResetCaption = () => {
    if (!onResetHomeCaption) return;
    onResetHomeCaption();
    setDraftTitle(defaultHomeTitle);
    setDraftDescription(defaultHomeDescription);
    toast.add({
      type: "info",
      title: "Home caption reset",
      description: "Default home page title and description have been restored.",
    });
  };

  return (
    <section className="settings-section" aria-label="Application Settings">
      <div className="section-heading">
        <div className="flex items-center gap-2.5">
          <span className="text-2xl" role="img" aria-label="Settings">
            ⚙️
          </span>
          <div>
            <h2 className="text-xl font-bold tracking-tight">Settings</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Customize appearance, theme, and background wallpaper
            </p>
          </div>
        </div>
      </div>

      <div className="settings-cards-stack">
        {/* Theme Settings Card */}
        <div className="panel settings-card">
          <div className="settings-card-header">
            <h3 className="settings-card-title">Theme Preferences</h3>
            <p className="settings-card-desc">
              Choose your preferred color theme or match your device's system settings.
            </p>
          </div>

          <div className="theme-selector-grid">
            {/* Light Mode */}
            <button
              type="button"
              className={`theme-option-card ${theme === "light" ? "active" : ""}`}
              onClick={() => onThemeChange("light")}
            >
              <div className="theme-option-icon-wrapper light">
                <Sun size={20} className="text-amber-500" />
              </div>
              <div className="theme-option-meta">
                <span className="theme-option-title">Light Mode</span>
                <span className="theme-option-desc">Bright and clean daytime look</span>
              </div>
              {theme === "light" && (
                <div className="theme-option-check">
                  <Check size={14} />
                </div>
              )}
            </button>

            {/* Dark Mode */}
            <button
              type="button"
              className={`theme-option-card ${theme === "dark" ? "active" : ""}`}
              onClick={() => onThemeChange("dark")}
            >
              <div className="theme-option-icon-wrapper dark">
                <Moon size={20} className="text-blue-400" />
              </div>
              <div className="theme-option-meta">
                <span className="theme-option-title">Dark Mode</span>
                <span className="theme-option-desc">Sleek dark theme for night viewing</span>
              </div>
              {theme === "dark" && (
                <div className="theme-option-check">
                  <Check size={14} />
                </div>
              )}
            </button>

            {/* System Default */}
            <button
              type="button"
              className={`theme-option-card ${theme === "system" ? "active" : ""}`}
              onClick={() => onThemeChange("system")}
            >
              <div className="theme-option-icon-wrapper system">
                <Monitor size={20} className="text-slate-500" />
              </div>
              <div className="theme-option-meta">
                <span className="theme-option-title">Same as Computer</span>
                <span className="theme-option-desc">Sync automatically with your device</span>
              </div>
              {theme === "system" && (
                <div className="theme-option-check">
                  <Check size={14} />
                </div>
              )}
            </button>
          </div>
        </div>

        {/* Custom Background Settings Card */}
        <div className="panel settings-card">
          <div className="settings-card-header">
            <h3 className="settings-card-title">Background Wallpaper</h3>
            <p className="settings-card-desc">
              Personalize the background picture displayed across all sections of KinDrive.
            </p>
          </div>

          <div className="wallpaper-settings-body">
            <div
              className="wallpaper-preview-wrapper"
              style={{
                backgroundImage: `linear-gradient(115deg, rgba(8, 18, 31, 0.7), rgba(8, 18, 31, 0.3)), url(${currentDisplayImage})`,
              }}
            >
              <div className="wallpaper-preview-content">
                <div className="wallpaper-preview-tag">
                  {stagedBackground ? (
                    <span className="tag-badge staged">📸 Previewing New Wallpaper</span>
                  ) : customBackground ? (
                    <span className="tag-badge custom">✨ Custom Wallpaper Active</span>
                  ) : (
                    <span className="tag-badge default">🏠 Default Wallpaper</span>
                  )}
                </div>
                <div className="wallpaper-preview-hero-text">
                  <span>{draftTitle.trim() || defaultHomeTitle}</span>
                  <p>{draftDescription.trim() || defaultHomeDescription}</p>
                </div>
              </div>
            </div>

            <input
              type="file"
              ref={fileInputRef}
              accept="image/png,image/jpeg,image/jpg,image/webp"
              hidden
              onChange={handleFileSelect}
            />

            <div className="wallpaper-actions-row">
              {stagedBackground ? (
                <div className="flex items-center gap-3 flex-wrap">
                  <Button
                    type="button"
                    onClick={handleApply}
                    disabled={processing}
                    className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    <Check size={16} /> Apply Changes
                  </Button>
                  <Button
                    type="button"
                    className="secondary-button flex items-center gap-1.5"
                    onClick={handleCancel}
                    disabled={processing}
                  >
                    <X size={16} /> Cancel
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-3 flex-wrap">
                  <Button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={processing}
                    className="flex items-center gap-2"
                  >
                    <Upload size={16} />
                    {processing ? "Optimizing…" : "Upload New Background"}
                  </Button>
                  {customBackground && (
                    <Button
                      type="button"
                      className="secondary-button flex items-center gap-1.5 text-muted-foreground"
                      onClick={handleReset}
                      disabled={processing}
                    >
                      <RotateCcw size={15} /> Reset to Default
                    </Button>
                  )}
                </div>
              )}
            </div>

            <form className="wallpaper-caption-fields" onSubmit={handleSaveCaption}>
              <div className="wallpaper-caption-field">
                <label htmlFor="home-caption-title" className="wallpaper-caption-label">
                  Home Page Title
                </label>
                <Input
                  id="home-caption-title"
                  type="text"
                  maxLength={60}
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder={defaultHomeTitle}
                />
              </div>

              <div className="wallpaper-caption-field">
                <label htmlFor="home-caption-description" className="wallpaper-caption-label">
                  Home Page Description
                </label>
                <textarea
                  id="home-caption-description"
                  className="wallpaper-caption-textarea"
                  rows={2}
                  maxLength={200}
                  value={draftDescription}
                  onChange={(e) => setDraftDescription(e.target.value)}
                  placeholder={defaultHomeDescription}
                />
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                <Button
                  type="submit"
                  disabled={!isCaptionDirty}
                  className="flex items-center gap-2"
                >
                  <Check size={16} /> Save Caption
                </Button>
                {isCaptionCustomized && (
                  <Button
                    type="button"
                    className="secondary-button flex items-center gap-1.5 text-muted-foreground"
                    onClick={handleResetCaption}
                  >
                    <RotateCcw size={15} /> Reset Caption
                  </Button>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
