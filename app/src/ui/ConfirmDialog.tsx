import { useRef } from "react";
import { useFocusTrap } from "./useFocusTrap";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  confirmTestid?: string;
  cancelTestid?: string;
  testid?: string;
  danger?: boolean;
  onConfirm(): void;
  onCancel(): void;
}

/** Modal confirmation (pattern-masks send, clear-data). Esc is handled globally. */
export function ConfirmDialog(props: ConfirmDialogProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  useFocusTrap(props.open, ref);
  if (!props.open) return null;
  return (
    <div className="pw-dialog-overlay" onClick={props.onCancel}>
      <div
        ref={ref}
        className="pw-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={props.title}
        data-testid={props.testid}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="pw-dialog-title">{props.title}</h2>
        <p className="pw-dialog-body">{props.body}</p>
        <div className="pw-dialog-actions">
          <button
            type="button"
            className={`pw-btn ${props.danger ? "pw-btn-danger-solid" : "pw-btn-primary"}`}
            data-testid={props.confirmTestid}
            onClick={props.onConfirm}
          >
            {props.confirmLabel}
          </button>
          <button
            type="button"
            className="pw-btn pw-btn-secondary"
            data-testid={props.cancelTestid}
            onClick={props.onCancel}
          >
            {props.cancelLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
