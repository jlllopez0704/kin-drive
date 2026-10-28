import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

export function FeedbackPrompt({ type = "success", message, onClose }) {
  const title = type === "error" ? "Something went wrong" : "Completed";
  const titleId = "feedback-prompt-title";

  return (
    <Modal open={Boolean(message)} onClose={onClose} labelledBy={titleId}>
      <h2 id={titleId}>{title}</h2>
      <p className="my-4">{message}</p>
      <div className="modal-actions">
        <Button type="button" onClick={onClose}>OK</Button>
      </div>
    </Modal>
  );
}
