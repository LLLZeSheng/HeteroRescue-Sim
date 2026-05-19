import { useSimStore } from "../app/store";

export function MetricCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="metric-card">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export function MetricsPanel() {
  const metrics = useSimStore((store) => store.metrics);
  const rows = [
    ["Detection Rate", percent(metrics.detectionRate)],
    ["Confirmation Rate", percent(metrics.confirmationRate)],
    ["Deadline Miss", percent(metrics.deadlineMissRate)],
    ["False Positive Workload", metrics.falsePositiveWorkload.toFixed(1)],
    ["Mean Detection Time", metrics.meanDetectionTime.toFixed(1)],
    ["Mean Confirmation Time", metrics.meanConfirmationTime.toFixed(1)],
    ["Energy Cost", metrics.totalEnergyCost.toFixed(1)],
    ["Risk Exposure", metrics.riskExposure.toFixed(1)],
    ["Response Latency", metrics.responseLatency.toFixed(1)],
    ["Communication", percent(metrics.communicationAvailability)]
  ];

  return (
    <div className="metrics-list">
      {rows.map(([label, value]) => (
        <div className="metric-row" key={label}>
          <span>{label}</span>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}

function percent(value: number) {
  return `${Math.round(value * 100)}%`;
}
