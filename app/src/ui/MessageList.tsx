import { useRef } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import type { AppMessage, Draft, ScreeningRun } from "../lib/service-types";
import { Badge } from "./Badge";
import { formatTime } from "./viewmodel";

export interface MessageListProps {
  messages: AppMessage[];
  selectedId: string | null;
  screeningId: string | null;
  runs: Record<string, ScreeningRun>;
  drafts: Record<string, Draft>;
  onSelect(id: string): void;
}

type ChipTone = "neutral" | "pulse" | "warn" | "danger" | "ok";

interface RowStatus {
  label: string;
  tone: ChipTone;
}

function rowStatus(
  msg: AppMessage,
  run: ScreeningRun | undefined,
  draft: Draft | undefined,
  screeningId: string | null,
): RowStatus {
  if (screeningId === msg.id) return { label: "Screening…", tone: "pulse" };
  if (draft && draft.status === "queued_offline") return { label: "Queued", tone: "warn" };
  if (draft && draft.status === "error") return { label: "Failed — retry", tone: "danger" };
  if (run) {
    return run.limited
      ? { label: "Limited", tone: "warn" }
      : { label: `${run.itemsCaught} caught`, tone: "ok" };
  }
  return { label: "Not screened", tone: "neutral" };
}

/** Roving-tabindex message list (DESIGN §3.1): j/k/↑/↓ move, Enter opens (native button). */
export function MessageList(props: MessageListProps) {
  const rowRefs = useRef(new Map<string, HTMLButtonElement>());
  const activeId = props.selectedId ?? props.messages[0]?.id ?? null;

  function move(delta: number, e: ReactKeyboardEvent): void {
    const list = props.messages;
    if (list.length === 0) return;
    const idx = list.findIndex((m) => m.id === props.selectedId);
    const next = Math.min(list.length - 1, Math.max(0, (idx < 0 ? 0 : idx) + delta));
    const target = list[next];
    if (!target) return;
    props.onSelect(target.id);
    rowRefs.current.get(target.id)?.focus();
    e.preventDefault();
  }

  return (
    <div
      className="pw-msg-list"
      onKeyDown={(e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === "j" || e.key === "ArrowDown") move(1, e);
        else if (e.key === "k" || e.key === "ArrowUp") move(-1, e);
      }}
    >
      {props.messages.map((m) => {
        const status = rowStatus(m, props.runs[m.id], props.drafts[m.id], props.screeningId);
        const selected = m.id === props.selectedId;
        return (
          <button
            key={m.id}
            type="button"
            className={`pw-msg-item${selected ? " pw-msg-item-selected" : ""}`}
            data-testid="msg-item"
            data-msg-id={m.id}
            tabIndex={m.id === activeId ? 0 : -1}
            aria-current={selected ? "true" : undefined}
            onClick={() => props.onSelect(m.id)}
            ref={(el) => {
              if (el) rowRefs.current.set(m.id, el);
              else rowRefs.current.delete(m.id);
            }}
          >
            <span className="pw-msg-top">
              <span className="pw-msg-from">{m.from}</span>
              {m.synthetic && <Badge variant="synthetic" label="synthetic" />}
            </span>
            <span className="pw-msg-subject">{m.subject}</span>
            <span className="pw-msg-meta">
              <span className={`pw-chip pw-chip-${status.tone}`}>{status.label}</span>
              <span className="pw-msg-time">{formatTime(m.receivedAt)}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
