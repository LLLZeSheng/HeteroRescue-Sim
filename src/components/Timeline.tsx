import { useMemo } from "react";
import { useSimStore } from "../app/store";

export function Timeline() {
  const state = useSimStore((store) => store.state);
  const progress = Math.min(100, (state.step / state.config.maxSteps) * 100);
  const eventMarkers = useMemo(
    () =>
      state.events.map((event) => ({
        left: `${(event.step / state.config.maxSteps) * 100}%`,
        event
      })),
    [state.events, state.config.maxSteps]
  );

  return (
    <div className="timeline">
      <div className="timeline-head">
        <span>Simulation Timeline</span>
        <strong>{Math.round((state.step * 5) / 60)} min</strong>
      </div>
      <div className="timeline-track">
        <div className="timeline-progress" style={{ width: `${progress}%` }} />
        {eventMarkers.map(({ left, event }) => (
          <span
            key={event.id}
            className={`event-marker ${state.processedEventIds.includes(event.id) ? "processed" : ""}`}
            style={{ left }}
            title={event.description}
          />
        ))}
      </div>
    </div>
  );
}
