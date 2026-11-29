import { useRef } from "react";
import type { DeviceModelStatus, Settings } from "../lib/service-types";
import { useFocusTrap } from "./useFocusTrap";

export interface SettingsDrawerProps {
  open: boolean;
  settings: Settings;
  device: DeviceModelStatus | null;
  downloadActive: boolean;
  downloadProgress: number | null;
  chromeVersion: string | null;
  onGateToggle(next: boolean): void;
  onClearData(): void;
  onClose(): void;
}

function modelStatusText(
  device: DeviceModelStatus | null,
  downloadActive: boolean,
  downloadProgress: number | null,
): string {
  if (downloadActive) {
    return downloadProgress !== null
      ? `Model downloading — ${Math.round(downloadProgress * 100)}%`
      : "Model downloading";
  }
  const availability = device?.availability ?? "unknown";
  if (availability === "available") return "Model ready";
  if (availability === "downloading") return "Model downloading";
  if (availability === "downloadable") return "Model needed — downloads on first use";
  if (availability === "unavailable") return "Model unavailable in this browser";
  return "Model status unknown";
}

const SHORTCUTS: Array<[string, string]> = [
  ["j / ↓", "next message"],
  ["k / ↑", "previous message"],
  ["Enter", "open message"],
  ["c", "copy draft"],
  ["/", "focus paste box"],
  ["?", "settings"],
  ["Esc", "close panel"],
];

/** Right slide-over: Privacy Gate, clear data, model card, shortcuts (DESIGN §3.8). */
export function SettingsDrawer(props: SettingsDrawerProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  useFocusTrap(props.open, ref);
  if (!props.open) return null;

  return (
    <>
      <div className="pw-overlay" onClick={props.onClose} aria-hidden="true" />
      <aside
        ref={ref}
        className="pw-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        data-testid="settings-drawer"
      >
        <header className="pw-drawer-head">
          <h2 className="pw-drawer-title">Settings</h2>
          <button type="button" className="pw-iconbtn" aria-label="Close settings" onClick={props.onClose}>
            ✕
          </button>
        </header>

        <section className="pw-drawer-section">
          <div className="pw-drawer-row">
            <div>
              <h3 className="pw-drawer-sub">Privacy Gate</h3>
              <p className="pw-drawer-desc">
                ON: on-device screening, masks and redaction — cloud sees masked text only. OFF:
                pattern masks still apply, but nothing is redacted and raw text beyond them is
                sent.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={props.settings.gateOn}
              aria-label="Privacy Gate"
              className={`pw-switch${props.settings.gateOn ? " pw-switch-on" : ""}`}
              data-testid="gate-toggle"
              onClick={() => props.onGateToggle(!props.settings.gateOn)}
            >
              {props.settings.gateOn ? "ON" : "OFF"}
            </button>
          </div>
        </section>

        <section className="pw-drawer-section">
          <h3 className="pw-drawer-sub">Local data</h3>
          <p className="pw-drawer-desc">
            Everything lives in this browser (IndexedDB): messages, screening runs, drafts and
            settings.
          </p>
          <button
            type="button"
            className="pw-btn pw-btn-secondary pw-btn-danger"
            data-testid="btn-clear-data"
            onClick={props.onClearData}
          >
            Clear all local data
          </button>
        </section>

        <section className="pw-drawer-section">
          <h3 className="pw-drawer-sub">On-device model</h3>
          <div className="pw-modelcard" data-testid="model-card">
            <span>{modelStatusText(props.device, props.downloadActive, props.downloadProgress)}</span>
            <span className="pw-modelcard-meta">
              {props.chromeVersion ? `Chrome ${props.chromeVersion}` : "Chrome version unavailable"}
            </span>
          </div>
        </section>

        <section className="pw-drawer-section">
          <h3 className="pw-drawer-sub">Shortcuts</h3>
          <ul className="pw-shortcuts">
            {SHORTCUTS.map(([key, action]) => (
              <li key={key}>
                <kbd className="pw-kbd">{key}</kbd> {action}
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </>
  );
}
