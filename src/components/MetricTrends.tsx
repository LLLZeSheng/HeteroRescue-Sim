import { useMemo } from "react";
import { useSimStore } from "../app/store";
import type { TimelinePoint } from "../sim/types";

type SeriesDef = {
  key: keyof Pick<TimelinePoint, "detectionRate" | "confirmationRate" | "deadlineMissRate" | "communicationAvailability">;
  label: string;
  color: string;
};

const series: SeriesDef[] = [
  { key: "detectionRate", label: "Detection", color: "#55c7ff" },
  { key: "confirmationRate", label: "Confirmation", color: "#75df9c" },
  { key: "deadlineMissRate", label: "Miss", color: "#f0785a" },
  { key: "communicationAvailability", label: "Comms", color: "#ffd166" }
];

export function MetricTrends() {
  const timeline = useSimStore((store) => store.state.timeline);
  const maxStep = useSimStore((store) => store.state.config.maxSteps);

  const paths = useMemo(() => {
    const width = 260;
    const height = 124;
    const pad = 12;
    return series.map((item) => ({
      ...item,
      d: timelineToPath(timeline, item.key, width, height, pad, maxStep)
    }));
  }, [timeline, maxStep]);

  return (
    <div className="trend-panel">
      <svg viewBox="0 0 260 124" role="img" aria-label="Metric trends">
        <line x1="12" y1="112" x2="248" y2="112" className="trend-grid" />
        <line x1="12" y1="12" x2="12" y2="112" className="trend-grid" />
        <line x1="12" y1="62" x2="248" y2="62" className="trend-grid muted" />
        {paths.map((path) => (
          <path key={path.key} d={path.d} fill="none" stroke={path.color} strokeWidth="2.4" strokeLinecap="round" />
        ))}
      </svg>
      <div className="trend-legend">
        {series.map((item) => (
          <span key={item.key}>
            <i style={{ background: item.color }} />
            {item.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function timelineToPath(
  timeline: TimelinePoint[],
  key: SeriesDef["key"],
  width: number,
  height: number,
  pad: number,
  maxStep: number
) {
  if (timeline.length === 0) return "";
  return timeline
    .map((point, index) => {
      const x = pad + (point.step / maxStep) * (width - pad * 2);
      const y = height - pad - point[key] * (height - pad * 2);
      return `${index === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}
