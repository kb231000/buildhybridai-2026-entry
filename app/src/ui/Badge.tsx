import type { InferenceSource } from "../lib/service-types";

export type BadgeVariant = "device" | "cloud" | "limited" | "queued" | "error" | "synthetic";

export interface BadgeProps {
  variant: BadgeVariant;
  label: string;
  testid?: string;
  dataValue?: string;
}

/** Pill badge: dot + label (DESIGN §3.5). One badge per surface. */
export function Badge(props: BadgeProps) {
  return (
    <span
      className={`pw-badge pw-badge-${props.variant}`}
      data-testid={props.testid}
      data-value={props.dataValue}
    >
      <span className="pw-badge-dot" aria-hidden="true" />
      {props.label}
    </span>
  );
}

const SOURCE: Record<InferenceSource | "limited", { variant: BadgeVariant; label: string }> = {
  on_device: { variant: "device", label: "On device" },
  in_cloud: { variant: "cloud", label: "Cloud" },
  limited: { variant: "limited", label: "Screening is limited — pattern masking only" },
};

/** Badge driven by inferenceSource; "limited" replaces it for floor-only runs. */
export function SourceBadge(props: { source: InferenceSource | "limited"; testid?: string }) {
  const s = SOURCE[props.source];
  return <Badge variant={s.variant} label={s.label} testid={props.testid} dataValue={props.source} />;
}
