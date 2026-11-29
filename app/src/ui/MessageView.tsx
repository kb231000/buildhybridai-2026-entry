import { Fragment, useMemo } from "react";
import type { AppMessage, ScreeningRun, Triage } from "../lib/service-types";
import { Badge, SourceBadge } from "./Badge";
import { EmptyState } from "./EmptyState";
import { buildHighlights, formatTime, joinedText } from "./viewmodel";
import type { HLKind } from "./viewmodel";

export interface MessageViewProps {
  msg: AppMessage | null;
  run: ScreeningRun | null;
  triage: Triage | null;
  screening: boolean;
  elapsedSec: number;
  error: string | null;
  onRetryError(): void;
  hasReadyDraft: boolean;
  badgeActive: boolean;
  onScreen(): void;
  onDraft(): void;
  onCopyDraft(): void;
  onFocusPaste(): void;
}

const HL_CLASS: Record<HLKind, string> = {
  email: "hl-email",
  phone: "hl-phone",
  order_number: "hl-order",
  name: "hl-name",
  address: "hl-address",
  hidden: "hl-hidden",
};

const HL_TAG: Record<HLKind, string> = {
  email: "email",
  phone: "phone",
  order_number: "order",
  name: "name",
  address: "address",
  hidden: "⚠ not-for-model",
};

const LEGEND_LABEL: Record<HLKind, string> = {
  email: "email",
  phone: "phone",
  order_number: "order",
  name: "name",
  address: "address",
  hidden: "hidden",
};

const LEGEND_ORDER: HLKind[] = ["email", "phone", "order_number", "name", "address", "hidden"];

/** Pane 2: header, status, highlighted body, legend, actions (DESIGN §3.2). */
export function MessageView(props: MessageViewProps) {
  const { msg, run } = props;
  const segs = useMemo(
    () => (msg && run ? buildHighlights(run, joinedText(msg)) : null),
    [msg, run],
  );
  const present = useMemo(() => {
    if (!segs) return [];
    const set = new Set<HLKind>();
    for (const s of segs) if (s.kind) set.add(s.kind);
    return LEGEND_ORDER.filter((k) => set.has(k));
  }, [segs]);

  if (!msg) {
    return (
      <EmptyState
        testid="empty-view"
        glyph="✉"
        title="No message selected"
        body="Press / to paste a message, or pick one from the list."
        actions={[{ label: "Paste a message", onClick: props.onFocusPaste }]}
      />
    );
  }

  const limited = run?.limited ?? false;

  return (
    <article className="pw-msg-view">
      <header className="pw-msg-head">
        <div className="pw-msg-head-row">
          <h1 className="pw-msg-subject-h">{msg.subject}</h1>
          {msg.synthetic && <Badge variant="synthetic" label="synthetic" />}
          {run && !props.screening && (
            <SourceBadge
              source={limited ? "limited" : run.inferenceSource}
              testid={props.badgeActive ? "badge-source" : undefined}
            />
          )}
        </div>
        <p className="pw-msg-fromline">
          From {msg.from} · {formatTime(msg.receivedAt)}
        </p>
      </header>

      {props.screening ? (
        <p className="pw-msg-status">
          Screening on device… (typically 5–80s depending on message size)
          <span className="pw-elapsed" aria-hidden="true">
            {props.elapsedSec}s
          </span>
        </p>
      ) : props.error ? (
        <div className="pw-msg-error" role="alert">
          <p className="pw-msg-errline">{props.error}</p>
          <button type="button" className="pw-btn pw-btn-secondary" onClick={props.onRetryError}>
            Retry
          </button>
        </div>
      ) : run ? (
        <div className="pw-msg-result">
          <p className="pw-msg-status">{run.itemsCaught} items caught</p>
          {props.triage && (
            <span
              className="pw-chip pw-chip-triage"
              data-testid="triage-chip"
              title="Triage — classified on device"
            >
              {props.triage.topic} · {props.triage.urgency} · {props.triage.needs_reply ? "yes" : "no"}
            </span>
          )}
        </div>
      ) : (
        <p className="pw-msg-status">Not screened yet</p>
      )}

      <div className="pw-msg-body">
        {segs
          ? segs.map((s, i) =>
              s.kind === null ? (
                <Fragment key={i}>{s.text}</Fragment>
              ) : (
                <mark key={i} className={`pw-hl ${HL_CLASS[s.kind]}`}>
                  <span className={`pw-hl-tag${s.kind === "hidden" ? " pw-hl-tag-danger" : ""}`}>
                    {HL_TAG[s.kind]}
                  </span>
                  {s.text}
                </mark>
              ),
            )
          : msg.body}
      </div>

      {segs && present.length > 0 && (
        <div className="pw-legend">
          {present.map((k) => (
            <span key={k} className="pw-legend-item">
              <mark className={`pw-hl ${HL_CLASS[k]}`}>{LEGEND_LABEL[k]}</mark>
            </span>
          ))}
        </div>
      )}

      {!props.screening && !props.error && (
        <footer className="pw-msg-actions">
          {run ? (
            <>
              <button
                type="button"
                className="pw-btn pw-btn-primary"
                data-testid="btn-draft"
                onClick={props.onDraft}
              >
                Draft reply
              </button>
              <button
                type="button"
                className="pw-btn pw-btn-secondary"
                data-testid="btn-rescreen"
                onClick={props.onScreen}
              >
                Re-screen
              </button>
              {props.hasReadyDraft && (
                <button type="button" className="pw-btn pw-btn-secondary" onClick={props.onCopyDraft}>
                  Copy draft
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                className="pw-btn pw-btn-primary"
                data-testid="btn-screen"
                onClick={props.onScreen}
              >
                Screen message
              </button>
              <button
                type="button"
                className="pw-btn pw-btn-secondary"
                data-testid="btn-draft"
                onClick={props.onDraft}
              >
                Draft reply
              </button>
            </>
          )}
        </footer>
      )}
    </article>
  );
}
