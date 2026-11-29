import type { ReactNode } from "react";

export interface BannerProps {
  variant: "firstrun" | "download" | "offline" | "unsupported";
  icon: string;
  testid?: string;
  actions?: ReactNode;
  children: ReactNode;
}

/** Full-width strip under the top bar (DESIGN §3.7). */
export function Banner(props: BannerProps) {
  return (
    <div className={`pw-banner pw-banner-${props.variant}`} data-testid={props.testid}>
      <span className="pw-banner-icon" aria-hidden="true">
        {props.icon}
      </span>
      <div className="pw-banner-text">{props.children}</div>
      {props.actions && <div className="pw-banner-actions">{props.actions}</div>}
    </div>
  );
}
