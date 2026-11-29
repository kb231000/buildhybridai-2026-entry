export interface EmptyAction {
  label: string;
  onClick(): void;
  primary?: boolean;
  testid?: string;
}

export interface EmptyStateProps {
  glyph?: string;
  title: string;
  body?: string;
  actions?: EmptyAction[];
  testid?: string;
  danger?: boolean;
}

/** Centered per-pane empty state: glyph, title, one body line, real actions (DESIGN §3.10). */
export function EmptyState(props: EmptyStateProps) {
  return (
    <div className={`pw-empty${props.danger ? " pw-empty-danger" : ""}`} data-testid={props.testid}>
      {props.glyph && (
        <span className="pw-empty-glyph" aria-hidden="true">
          {props.glyph}
        </span>
      )}
      <h2 className="pw-empty-title">{props.title}</h2>
      {props.body && <p className="pw-empty-body">{props.body}</p>}
      {props.actions && props.actions.length > 0 && (
        <div className="pw-empty-actions">
          {props.actions.map((a) => (
            <button
              key={a.label}
              type="button"
              className={`pw-btn ${a.primary ? "pw-btn-primary" : "pw-btn-secondary"}`}
              data-testid={a.testid}
              onClick={a.onClick}
            >
              {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
