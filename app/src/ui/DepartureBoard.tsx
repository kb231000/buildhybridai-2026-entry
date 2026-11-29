import { EmptyState } from "./EmptyState";
import type { BoardRow } from "./viewmodel";

export type BoardMaskedState = "sent" | "queued" | "failed" | "pending" | "none";

export interface DepartureBoardProps {
  hasMessage: boolean;
  rows: BoardRow[] | null;
  maskedState: BoardMaskedState;
  maskedRows: BoardRow[] | null;
  gateOnAtDispatch: boolean | null;
  caught: number | null;
  hiddenCount: number;
  words: number | null;
  tokens: number | null;
  screenError: string | null;
  onTurnGateOn(): void;
  onRetryScreen(): void;
}

/**
 * The centerpiece (DESIGN §3.3): RAW column = from+subject+body, MASKED column
 * = what actually left the device. Counters are visual-only (aria-hidden);
 * the polite live region announces the same facts once.
 */
export function DepartureBoard(props: DepartureBoardProps) {
  const { rows, maskedState, maskedRows } = props;
  const showGrid = rows !== null && rows.length > 0 && maskedState !== "none";
  const rowCount = rows?.length ?? 0;
  const gateOffSent = maskedState === "sent" && props.gateOnAtDispatch === false;

  return (
    <section
      className="pw-board"
      data-testid="board"
      tabIndex={0}
      aria-label="Departure board — what stayed on device vs what was sent to cloud"
    >
      <header className="pw-board-head">
        <span className="pw-board-title">DEPARTURES</span>
        {gateOffSent && <span className="pw-board-statechip">raw sent (pattern masks only)</span>}
        <span className="pw-board-chips" aria-hidden="true">
          <span className="pw-chip pw-chip-neutral" data-testid="board-caught">
            {props.caught === null ? "Caught —" : `Caught ${props.caught}`}
          </span>
          {props.hiddenCount > 0 && (
            <span className="pw-chip pw-chip-danger">⚠ {props.hiddenCount} not sent</span>
          )}
        </span>
        <span className="pw-board-counters" aria-hidden="true">
          <span data-testid="board-words">words read on device: {props.words ?? "—"}</span>
          <span aria-hidden="true"> · </span>
          <span data-testid="board-tokens">
            tokens sent to cloud (approximate — Count Tokens unavailable in hybrid mode):{" "}
            {props.tokens ?? "—"}
          </span>
        </span>
      </header>

      {props.screenError && maskedState === "none" && rows === null ? (
        <EmptyState
          testid="board-error"
          glyph="⚠"
          title="Screening failed — raw text never left the device"
          body={props.screenError}
          actions={[{ label: "Retry", onClick: props.onRetryScreen }]}
          danger
        />
      ) : !showGrid ? (
        <EmptyState
          testid="board-empty"
          glyph="▤"
          title="Nothing screened yet — open a message"
          body="Screen a message to fill the RAW column; the MASKED column fills when a draft is sent."
        />
      ) : (
        <>
          <div className="pw-board-colshead" aria-hidden="true">
            <span>RAW</span>
            <span>MASKED (what left)</span>
          </div>
          <div className="pw-board-grid" style={{ gridTemplateRows: `repeat(${rowCount}, auto)` }}>
            <div className="pw-board-col" data-testid="board-raw">
              {rows!.map((r, i) => (
                <span
                  key={`raw-${i}`}
                  className={`pw-board-cell pw-cell-${r.kind}${r.kind === "replaced" ? " pw-cell-raw-strong" : ""}`}
                  style={{ gridRow: String(i + 1), gridColumn: "1" }}
                >
                  {r.raw}
                </span>
              ))}
            </div>
            <div className="pw-board-col" data-testid="board-masked">
              {maskedState === "sent" && maskedRows ? (
                maskedRows.map((r, i) => (
                  <span
                    key={`masked-${i}`}
                    className={`pw-board-cell pw-cell-${r.kind}${r.kind === "replaced" ? " pw-cell-token" : ""}`}
                    style={{ gridRow: String(i + 1), gridColumn: "2" }}
                  >
                    {r.kind === "hidden" ? "── not sent ──" : r.masked}
                  </span>
                ))
              ) : (
                <span
                  className={`pw-board-cell pw-board-masked-note${
                    maskedState === "queued"
                      ? " pw-note-queued"
                      : maskedState === "failed"
                        ? " pw-note-failed"
                        : ""
                  }`}
                  style={{ gridRow: `1 / ${rowCount + 1}`, gridColumn: "2" }}
                >
                  {maskedState === "queued"
                    ? "queued — sends automatically when you are back online"
                    : maskedState === "failed"
                      ? "not sent — the cloud call failed"
                      : "Nothing sent yet — this column fills when a draft is dispatched."}
                </span>
              )}
            </div>
          </div>
          {gateOffSent && (
            <div className="pw-board-notice" role="status">
              <span>Privacy Gate is off — text beyond pattern masks left the device</span>
              <button type="button" className="pw-btn pw-btn-secondary" onClick={props.onTurnGateOn}>
                Turn gate on
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
