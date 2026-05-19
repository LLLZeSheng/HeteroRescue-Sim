import { distance2 } from "./math";
import type { Metrics, SimulationState } from "./types";

export function computeMetrics(state: SimulationState): Metrics {
  const detectedTargets = state.trueTargets.filter((target) => target.status !== "hidden").length;
  const confirmedTargets = state.trueTargets.filter((target) => target.status === "confirmed").length;
  const falsePositiveTasks = state.tasks.filter((task) => task.isTruePositiveHidden === false);
  const completedTasks = state.tasks.filter((task) => task.status === "completed");
  const expiredTargets = state.trueTargets.filter((target) => target.status === "expired").length;
  const totalEnergy = state.agents.reduce((sum, agent) => sum + (agent.maxEnergy - agent.energy), 0);
  const riskExposure = state.agents.reduce((sum, agent) => sum + agent.riskExposure, 0);

  const detectionTimes = state.detections
    .filter((detection) => detection.isTruePositiveHidden)
    .map((detection) => detection.timestamp);
  const confirmationTimes = completedTasks.map((task) => Math.max(0, state.step - task.createdStep));
  const responseTimes = state.tasks
    .filter((task) => task.assignedAgentId)
    .map((task) => Math.max(0, (state.timeline.find((p) => p.step >= task.createdStep)?.step ?? task.createdStep) - task.createdStep + 1));

  const availableLinks = state.agents.filter((agent) => agent.kind !== "uav").reduce((sum, agent) => {
    const hasRelay = state.agents.some((uav) => uav.kind === "uav" && distance2(uav.position, agent.position) <= uav.communicationRange);
    return sum + (hasRelay ? 1 : 0);
  }, 0);
  const groundAgents = Math.max(1, state.agents.filter((agent) => agent.kind !== "uav").length);

  return {
    detectionRate: ratio(detectedTargets, state.trueTargets.length),
    confirmationRate: ratio(confirmedTargets, state.trueTargets.length),
    falsePositiveWorkload: falsePositiveTasks.reduce((sum, task) => sum + (task.status === "completed" ? 1 : 0.45), 0),
    meanDetectionTime: mean(detectionTimes),
    meanConfirmationTime: mean(confirmationTimes),
    deadlineMissRate: ratio(expiredTargets, state.trueTargets.length),
    totalEnergyCost: totalEnergy,
    riskExposure,
    responseLatency: mean(responseTimes),
    communicationAvailability: availableLinks / groundAgents,
    completedTasks: completedTasks.length,
    pendingTasks: state.tasks.filter((task) => task.status === "pending" || task.status === "assigned" || task.status === "in_progress").length
  };
}

function ratio(a: number, b: number) {
  return b <= 0 ? 0 : a / b;
}

function mean(values: number[]) {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function exportExperiment(state: SimulationState) {
  return {
    scenario: state.config,
    step: state.step,
    agents: state.agents,
    tasks: state.tasks.map(({ isTruePositiveHidden: _hidden, ...task }) => task),
    detections: state.detections.map(({ isTruePositiveHidden: _hidden, ...detection }) => detection),
    metrics: computeMetrics(state),
    timeline: state.timeline
  };
}
