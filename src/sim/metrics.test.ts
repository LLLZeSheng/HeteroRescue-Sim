import { describe, expect, it } from "vitest";
import { createInitialState } from "./scenario";
import { advanceSimulation } from "./step";
import { computeMetrics } from "./metrics";

describe("simulation core", () => {
  it("is reproducible for a fixed seed and policy", () => {
    let a = createInitialState(123);
    let b = createInitialState(123);

    for (let i = 0; i < 24; i += 1) {
      a = advanceSimulation(a, "GreedyValue");
      b = advanceSimulation(b, "GreedyValue");
    }

    expect(a.detections.length).toBe(b.detections.length);
    expect(a.tasks.length).toBe(b.tasks.length);
    expect(computeMetrics(a).totalEnergyCost).toBeCloseTo(computeMetrics(b).totalEnergyCost, 6);
  });

  it("keeps metrics in expected ranges", () => {
    let state = createInitialState(42);
    for (let i = 0; i < 40; i += 1) {
      state = advanceSimulation(state, "RiskAware");
    }

    const metrics = computeMetrics(state);
    expect(metrics.detectionRate).toBeGreaterThanOrEqual(0);
    expect(metrics.detectionRate).toBeLessThanOrEqual(1);
    expect(metrics.confirmationRate).toBeGreaterThanOrEqual(0);
    expect(metrics.confirmationRate).toBeLessThanOrEqual(1);
    expect(metrics.totalEnergyCost).toBeGreaterThan(0);
  });
});
