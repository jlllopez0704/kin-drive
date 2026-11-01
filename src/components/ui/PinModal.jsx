import { useEffect, useRef, useState } from "react";
import { Modal } from "./modal";
import { Button } from "./button";
import { Lock } from "lucide-react";

function PinModalForm({
  title = "Enter PIN",
  description,
  actionLabel = "Confirm",
  onConfirm,
  onClose,
  showIcon = true,
}) {
  const [pins, setPins] = useState(["", "", "", "", "", ""]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const inputRefs = useRef([]);

  useEffect(() => {
    const timer = setTimeout(() => {
      inputRefs.current[0]?.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, []);

  const handleChange = (index, value) => {
    const digit = value.replace(/\D/g, "").slice(-1);
    const nextPins = [...pins];
    nextPins[index] = digit;
    setPins(nextPins);
    setError("");

    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, event) => {
    if (event.key === "Backspace") {
      if (!pins[index] && index > 0) {
        event.preventDefault();
        const nextPins = [...pins];
        nextPins[index - 1] = "";
        setPins(nextPins);
        inputRefs.current[index - 1]?.focus();
      }
    } else if (event.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < 5) {
      inputRefs.current[index + 1]?.focus();
    } else if (event.key === "Enter") {
      event.preventDefault();
      handleSubmit();
    }
  };

  const handlePaste = (event) => {
    event.preventDefault();
    const pastedData = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pastedData) return;

    const nextPins = [...pins];
    for (let i = 0; i < 6; i++) {
      nextPins[i] = pastedData[i] || "";
    }
    setPins(nextPins);
    setError("");

    const nextFocusIndex = Math.min(pastedData.length, 5);
    inputRefs.current[nextFocusIndex]?.focus();
  };

  const handleSubmit = async (event) => {
    if (event) event.preventDefault();
    const pin = pins.join("");
    if (pin.length !== 6) {
      setError("Please enter all 6 digits.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const result = await onConfirm(pin);
      if (result === false) {
        return;
      }
      onClose();
    } catch (err) {
      setError(err.message || "Failed to process request. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col items-center text-center p-2">
      {showIcon && (
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-300">
          <Lock size={24} />
        </div>
      )}
      <h2 id="pin-modal-title" className="text-xl font-semibold text-slate-800 dark:text-slate-100">
        {title}
      </h2>
      {description && (
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-sm">
          {description}
        </p>
      )}

      <div className="pin-inputs-container" onPaste={handlePaste}>
        {pins.map((digit, index) => (
          <input
            key={index}
            ref={(el) => (inputRefs.current[index] = el)}
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={1}
            value={digit}
            autoComplete="off"
            className="pin-digit-input"
            onChange={(e) => handleChange(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(index, e)}
          />
        ))}
      </div>

      {error && (
        <div className="mb-3 text-sm font-medium text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="modal-actions w-full justify-center mt-2 flex gap-3">
        <Button
          type="submit"
          disabled={loading || pins.join("").length !== 6}
          className="px-6"
        >
          {loading ? "Processing..." : actionLabel}
        </Button>
        <Button
          type="button"
          className="secondary-button"
          onClick={onClose}
          disabled={loading}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function PinModal({
  open,
  onClose,
  ...props
}) {
  if (!open) return null;

  return (
    <Modal open={open} onClose={onClose} width={420} labelledBy="pin-modal-title">
      <PinModalForm onClose={onClose} {...props} />
    </Modal>
  );
}
