import { Badge, SourceBadge } from "./Badge";
import { formatTime } from "./viewmodel";

export type HistoryBadge = "on_device" | "in_cloud" | "limited" | "queued" | "error";

export interface HistoryEntry {
  key: string;
  msgId: string;
  subject: string;
  at: number;
  kind: "screening" | "draft" | "departure";
  detail: string;
  badge: HistoryBadge | null;
  synthetic: boolean;
}

export interface HistoryListProps {
  entries: HistoryEntry[];
  open: boolean;
  onToggle(): void;
  onSelect(msgId: string): void;
}

const KIND_LABEL = {
  screening: "screening",
  draft: "draft",
  departure: "departure",
} as const;

/** Collapsible recent-activity section pinned to the list column (DESIGN §3.9). */
export function HistoryList(props: HistoryListProps) {
  return (
    <section className="pw-history" data-testid="history" aria-label="Recent activity">
      <button
        type="button"
        className="pw-history-head"
        aria-expanded={props.open}
        onClick={props.onToggle}
      >
        RECENT
        <span className="pw-history-caret" aria-hidden="true">
          {props.open ? "▾" : "▸"}
        </span>
      </button>
      {props.open &&
        (props.entries.length === 0 ? (
          <p className="pw-history-empty">No screenings yet</p>
        ) : (
          <ul className="pw-history-rows">
            {props.entries.map((e) => (
              <li key={e.key}>
                <button type="button" className="pw-history-row" onClick={() => props.onSelect(e.msgId)}>
                  <span className="pw-history-time">{formatTime(e.at)}</span>
                  <span className="pw-history-subject">{e.subject}</span>
                  <span className="pw-history-kind">{KIND_LABEL[e.kind]}</span>
                  <span className="pw-history-detail">{e.detail}</span>
                  {e.synthetic && <Badge variant="synthetic" label="synthetic" />}
                  {e.badge &&
                    (e.badge === "queued" ? (
                      <Badge variant="queued" label="Queued" />
                    ) : e.badge === "error" ? (
                      <Badge variant="error" label="Error" />
                    ) : (
                      <SourceBadge source={e.badge} />
                    ))}
                </button>
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}
