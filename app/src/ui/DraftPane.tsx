import { Fragment } from "react";
import type { Draft } from "../lib/service-types";
import { Badge, SourceBadge } from "./Badge";
import { splitSentences } from "./viewmodel";

export interface DraftPaneProps {
  draft: Draft | null;
  drafting: boolean;
  elapsedSec: number;
  error: string | null;
  maskedText: string | null;
  restoredText: string | null;
  showRestored: boolean;
  onToggleRestored(): void;
  selectedSentence: string | null;
  onSelectSentence(sentence: string | null): void;
  badgeActive: boolean;
  rephrasing: boolean;
  copyNote: string | null;
  onCopy(): void;
  onCopyMasked(): void;
  onRephrase(): void;
  onRetryError(): void;
  onRetryQueued(): void;
  onDeleteQueued(): void;
}

/** Pane 3 bottom: draft text, badges, copy/rephrase, queued and error states (DESIGN §3.4). */
export function DraftPane(props: DraftPaneProps) {
  const { draft } = props;
  const ready = draft !== null && draft.status === "ready";
  const text = ready
    ? props.showRestored && props.restoredText !== null
      ? props.restoredText
      : draft.maskedReply
    : null;

  return (
    <section className="pw-draft" aria-label="Draft reply">
      <header className="pw-draft-head">
        <span className="pw-draft-label">DRAFT</span>
        {ready && (
          <SourceBadge
            source={draft.inferenceSource}
            testid={props.badgeActive ? "badge-source" : undefined}
          />
        )}
        {draft !== null && draft.status === "queued_offline" && (
          <Badge variant="queued" label="Queued" />
        )}
        {draft !== null && draft.status === "error" && <Badge variant="error" label="Error" />}
      </header>

      {props.drafting ? (
        <p className="pw-draft-statusline">
          Drafting in cloud… (typically 4–8s)
          <span className="pw-elapsed" aria-hidden="true">
            {props.elapsedSec}s
          </span>
        </p>
      ) : text !== null ? (
        <>
          {props.error && (
            <p className="pw-msg-errline" role="alert">
              {props.error}
            </p>
          )}
          {ready && draft.rawValueWarning && (
            <p className="pw-draft-warn" role="status">
              ⚠ {draft.rawValueWarning}
            </p>
          )}
          <div
            className="pw-draft-body"
            data-testid="draft-text"
            aria-label={props.showRestored ? "Draft with real values restored" : "Masked draft"}
          >
            {props.showRestored
              ? text
              : splitSentences(text).map((s, i) => (
                  <Fragment key={i}>
                    <button
                      type="button"
                      className={`pw-sentence${props.selectedSentence === s ? " pw-sentence-selected" : ""}`}
                      aria-pressed={props.selectedSentence === s}
                      onClick={() =>
                        props.onSelectSentence(props.selectedSentence === s ? null : s)
                      }
                    >
                      {s}
                    </button>{" "}
                  </Fragment>
                ))}
          </div>
        </>
      ) : draft !== null && draft.status === "queued_offline" ? (
        <div className="pw-draft-queued">
          <span className="pw-queuedchip" data-testid="offline-chip" role="status">
            Queued — offline; retries automatically when back online
          </span>
          <div className="pw-draft-actions">
            <button type="button" className="pw-btn pw-btn-secondary" onClick={props.onRetryQueued}>
              Retry now
            </button>
            <button type="button" className="pw-btn pw-btn-ghost" onClick={props.onDeleteQueued}>
              Delete
            </button>
          </div>
        </div>
      ) : draft !== null && draft.status === "error" ? (
        <div className="pw-draft-error" role="alert">
          <p className="pw-msg-errline">{props.error ?? "Drafting failed"}</p>
          <div className="pw-draft-actions">
            <button type="button" className="pw-btn pw-btn-secondary" onClick={props.onRetryError}>
              Retry
            </button>
            {props.maskedText !== null && (
              <button type="button" className="pw-btn pw-btn-ghost" onClick={props.onCopyMasked}>
                Copy masked draft
              </button>
            )}
          </div>
        </div>
      ) : (
        <p className="pw-draft-statusline">Draft appears here after screening</p>
      )}

      {(props.drafting || ready) && (
        <footer className="pw-draft-actions">
          <button
            type="button"
            className="pw-btn pw-btn-primary"
            data-testid="btn-copy"
            aria-disabled={props.drafting || !ready}
            onClick={props.onCopy}
          >
            Copy
          </button>
          {ready && (
            <>
              <button
                type="button"
                className="pw-btn pw-btn-secondary"
                data-testid="btn-rephrase"
                aria-disabled={!props.selectedSentence || props.rephrasing}
                title={props.selectedSentence ? undefined : "Select a sentence in the draft first"}
                onClick={props.onRephrase}
              >
                Rephrase
              </button>
              <button type="button" className="pw-btn pw-btn-ghost" onClick={props.onToggleRestored}>
                {props.showRestored ? "Hide restored preview" : "Show restored preview"}
              </button>
              {!props.selectedSentence && !props.rephrasing && (
                <span className="pw-action-note">Select a sentence to rephrase</span>
              )}
              {props.rephrasing && <span className="pw-action-note">Rephrasing…</span>}
            </>
          )}
          {props.drafting && <span className="pw-action-note">Draft not ready</span>}
        </footer>
      )}

      <p className="pw-copynote" data-testid="copy-confirmation" aria-live="polite">
        {props.copyNote ?? ""}
      </p>
    </section>
  );
}
