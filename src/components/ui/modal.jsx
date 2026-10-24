import { useEffect } from "react";

export function Modal({
  open,
  onClose,
  children,
  className = "",
  labelledBy,
  closeOnBackdrop = true,
  width,
  height,
}) {
  useEffect(() => {
    if (!open || !onClose) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        className={`account-modal ${className}`.trim()}
        style={{ ...(width !== undefined ? { width } : {}), ...(height !== undefined ? { height } : {}) }}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
      >
        {children}
      </div>
    </div>
  );
}
