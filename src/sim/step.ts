import { clamp, distance2, distance3, keyFor, moveToward, sigmoid } from "./math";
import { SeededRandom } from "./random";
import { assignTasks } from "./policies";
import { cellAt, cellsInRadius, detectionKeys, findNearestReachableCell } from "./selectors";
import type { Agent, CellState, Detection, PolicyName, RescueTask, SimulationState, TimelinePoint, Vec3 } from "./types";

export function advanceSimulation(input: SimulationState, policy: PolicyName): SimulationState {
  const state = structuredClone(input) as SimulationState;
  const rng = new SeededRandom(state.config.seed + state.step * 7919);
  state.step += 1;

  processEvents(state);
  expireTasks(state);
  runUavSearch(state, rng);
  for (const assignment of assignTasks(state, policy)) {
    const agent = state.agents.find((a) => a.id === assignment.agentId);
    const task = state.tasks.find((t) => t.id === assignment.taskId);
    if (agent && task) {
      agent.targetTaskId = task.id;
      agent.status = "moving";
      task.assignedAgentId = agent.id;
      task.status = "assigned";
    }
  }
  runGroundAgents(state, rng);
  state.timeline.push(makeTimelinePoint(state));
  return state;
}

export function runToEnd(input: SimulationState, policy: PolicyName): SimulationState {
  let state = input;
  while (state.step < state.config.maxSteps) {
    state = advanceSimulation(state, policy);
  }
  return state;
}

function processEvents(state: SimulationState) {
  const dueEvents = state.events.filter((event) => event.step <= state.step && !state.processedEventIds.includes(event.id));
  for (const event of dueEvents) {
    const cells = cellsInRadius(state, event.position, event.radius);
    for (const cell of cells) {
      const falloff = 1 - distance2(cell, event.position) / Math.max(1, event.radius);
      if (event.type === "smoke") {
        cell.visibility = clamp(cell.visibility - event.magnitude * falloff);
        cell.communicationLoss = clamp(cell.communicationLoss + event.magnitude * 0.55 * falloff);
      }
      if (event.type === "aftershock") {
        cell.damageLevel = clamp(cell.damageLevel + event.magnitude * falloff);
        cell.risk = clamp(cell.risk + event.magnitude * 0.85 * falloff);
        cell.traversability = clamp(cell.traversability + event.magnitude * 0.65 * falloff);
        if (cell.type === "building" && cell.damageLevel > 0.76) cell.type = "rubble";
      }
      if (event.type === "road_blockage" && cell.type === "road") {
        cell.type = "rubble";
        cell.traversability = clamp(cell.traversability + event.magnitude);
        cell.risk = clamp(cell.risk + event.magnitude * 0.45);
      }
      if (event.type === "fire_growth") {
        cell.risk = clamp(cell.risk + event.magnitude * falloff);
        if (falloff > 0.65) cell.type = "fire";
      }
      if (event.type === "survivor_signal") {
        cell.targetPrior = clamp(cell.targetPrior + event.magnitude * falloff);
        cell.uncertainty = clamp(cell.uncertainty + event.magnitude * 0.35 * falloff);
      }
    }
    state.processedEventIds.push(event.id);
  }
}

function expireTasks(state: SimulationState) {
  for (const task of state.tasks) {
    if (task.status !== "completed" && task.status !== "failed" && state.step > task.deadlineStep) {
      task.status = "expired";
      const agent = state.agents.find((a) => a.targetTaskId === task.id);
      if (agent) {
        agent.targetTaskId = undefined;
        agent.status = "idle";
      }
    }
  }
  for (const target of state.trueTargets) {
    if (target.status !== "confirmed" && state.step > target.deadlineStep) target.status = "expired";
  }
}

function runUavSearch(state: SimulationState, rng: SeededRandom) {
  const existingDetections = detectionKeys(state);
  const searchFrontier = state.cells
    .filter((cell) => !cell.searched && cell.type !== "safe_zone")
    .sort((a, b) => searchValue(b, state) - searchValue(a, state));

  for (const uav of state.agents.filter((agent) => agent.kind === "uav" && agent.energy > 5)) {
    const targetCell = searchFrontier.find((cell) => !isTooCloseToOtherUav(cell, uav, state)) ?? searchFrontier[0];
    if (!targetCell) continue;
    moveAgentToward(state, uav, { x: targetCell.x, y: targetCell.y, z: 8 }, 0.5);
    uav.status = "searching";
    const scanned = cellsInRadius(state, uav.position, uav.sensingRange);
    for (const cell of scanned) {
      cell.searched = true;
      cell.uncertainty = clamp(cell.uncertainty * 0.72);
      detectAtCell(state, rng, uav, cell, existingDetections);
    }
    uav.energy = Math.max(0, uav.energy - 0.42 - scanned.length * 0.003);
    if (uav.energy <= 0) uav.status = "depleted";
  }
}

function searchValue(cell: CellState, state: SimulationState) {
  const eventBoost = state.events.some((event) => event.step > state.step && distance2(cell, event.position) < event.radius + 3) ? 0.05 : 0;
  return cell.targetPrior * 1.2 + cell.uncertainty * 0.7 - cell.risk * 0.35 + eventBoost;
}

function isTooCloseToOtherUav(cell: CellState, uav: Agent, state: SimulationState) {
  return state.agents.some(
    (other) => other.id !== uav.id && other.kind === "uav" && distance2(other.position, cell) < uav.sensingRange * 1.8
  );
}

function detectAtCell(
  state: SimulationState,
  rng: SeededRandom,
  uav: Agent,
  cell: CellState,
  existingDetections: Set<string>
) {
  if (existingDetections.has(keyFor(cell.x, cell.y))) return;
  const trueTarget = state.trueTargets.find(
    (target) => target.status !== "confirmed" && Math.round(target.position.x) === cell.x && Math.round(target.position.y) === cell.y
  );
  const smokePenalty = cell.visibility < 0.58 ? 0.28 : 0;
  const detectProbability = trueTarget
    ? sigmoid(1.3 + cell.targetPrior * 1.2 + cell.visibility - cell.risk * 0.35 - smokePenalty)
    : sigmoid(-3.3 + cell.targetPrior * 1.5 + cell.damageLevel * 1.1 + (1 - cell.visibility) * 0.7);
  if (rng.next() > detectProbability) return;

  const detection: Detection = {
    id: `D-${state.step}-${state.detections.length + 1}`,
    sourceAgentId: uav.id,
    position: { x: cell.x, y: cell.y, z: cell.type === "building" ? 1 : 0 },
    confidence: clamp(detectProbability + rng.between(-0.12, 0.12)),
    timestamp: state.step,
    isTruePositiveHidden: Boolean(trueTarget),
    trueTargetId: trueTarget?.id
  };
  state.detections.push(detection);
  existingDetections.add(keyFor(cell.x, cell.y));
  if (trueTarget) trueTarget.status = "suspected";

  const task: RescueTask = {
    id: `C-${state.step}-${state.tasks.length + 1}`,
    type: "confirm",
    position: detection.position,
    priority: trueTarget?.priority ?? clamp(cell.targetPrior + rng.between(0.05, 0.25)),
    confidence: detection.confidence,
    risk: cell.risk,
    traversability: cell.traversability,
    deadlineStep: trueTarget?.deadlineStep ?? state.step + rng.int(45, 105),
    createdStep: state.step,
    sourceAgentId: uav.id,
    status: "pending",
    isTruePositiveHidden: detection.isTruePositiveHidden,
    trueTargetId: detection.trueTargetId
  };
  state.tasks.push(task);
}

function runGroundAgents(state: SimulationState, rng: SeededRandom) {
  for (const agent of state.agents.filter((a) => a.kind !== "uav" && a.energy > 0)) {
    const task = state.tasks.find((t) => t.id === agent.targetTaskId);
    if (!task || task.status === "completed" || task.status === "expired" || task.status === "failed") {
      agent.targetTaskId = undefined;
      agent.status = "idle";
      continue;
    }
    const targetCell = findNearestReachableCell(state, agent, task.position);
    const target: Vec3 = { x: targetCell.x, y: targetCell.y, z: 0 };
    const distanceBefore = distance3(agent.position, target);
    if (distanceBefore > 0.7) {
      moveAgentToward(state, agent, target, groundMoveCostMultiplier(agent, targetCell));
      agent.status = "moving";
      task.status = "in_progress";
    } else {
      confirmTask(state, rng, agent, task, targetCell);
    }
  }
}

function groundMoveCostMultiplier(agent: Agent, cell: CellState) {
  if (agent.kind === "quadruped") return 0.86 + cell.traversability * 0.5;
  return 1.05 + cell.traversability * 0.95;
}

function moveAgentToward(state: SimulationState, agent: Agent, target: Vec3, energyFactor: number) {
  const before = agent.position;
  const next = moveToward(agent.position, target, agent.speed);
  const moved = distance3(before, next);
  agent.position = next;
  agent.path.push(next);
  agent.distanceTravelled += moved;
  const cell = cellAt(state, next.x, next.y);
  const risk = cell?.risk ?? 0;
  agent.riskExposure += risk * (agent.kind === "uav" ? 0.18 : agent.kind === "quadruped" ? 0.68 : 1);
  agent.energy = Math.max(0, agent.energy - moved * energyFactor - risk * 0.05);
  if (agent.energy <= 0) agent.status = "depleted";
}

function confirmTask(state: SimulationState, rng: SeededRandom, agent: Agent, task: RescueTask, cell: CellState) {
  const relayBonus = hasUavRelay(state, task.position) ? 0.15 : 0;
  const probability = sigmoid(
    -0.2 +
      agent.closeSensingAbility * 1.75 +
      agent.terrainCapability * 1.25 -
      cell.traversability * 1.1 -
      cell.risk * 1.2 +
      relayBonus
  );
  const success = rng.next() < probability;
  task.status = success ? "completed" : "failed";
  agent.status = success ? "confirming" : "idle";
  agent.completedTasks += success ? 1 : 0;
  agent.energy = Math.max(0, agent.energy - 4.5 - cell.risk * 2.2);
  agent.targetTaskId = undefined;
  cell.uncertainty = 0;
  cell.targetPrior = task.isTruePositiveHidden && success ? 1 : clamp(cell.targetPrior * 0.28);
  if (task.trueTargetId && success) {
    const target = state.trueTargets.find((t) => t.id === task.trueTargetId);
    if (target) target.status = "confirmed";
  }
}

function hasUavRelay(state: SimulationState, position: Vec3) {
  return state.agents.some((agent) => agent.kind === "uav" && distance2(agent.position, position) <= agent.communicationRange);
}

function makeTimelinePoint(state: SimulationState): TimelinePoint {
  const confirmed = state.trueTargets.filter((target) => target.status === "confirmed").length;
  const detected = state.trueTargets.filter((target) => target.status !== "hidden").length;
  const expired = state.trueTargets.filter((target) => target.status === "expired").length;
  const energy = state.agents.reduce((sum, agent) => sum + agent.energy, 0);
  const pending = state.tasks.filter((task) => task.status === "pending" || task.status === "assigned" || task.status === "in_progress").length;
  const risk = state.agents.reduce((sum, agent) => sum + agent.riskExposure, 0);
  const assignedTasks = state.tasks.filter((task) => task.assignedAgentId);
  const responseTimes = assignedTasks.map((task) => Math.max(0, state.step - task.createdStep));
  const groundAgents = state.agents.filter((agent) => agent.kind !== "uav");
  const linkedGroundAgents = groundAgents.filter((agent) =>
    state.agents.some((uav) => uav.kind === "uav" && distance2(uav.position, agent.position) <= uav.communicationRange)
  );
  const targetCount = Math.max(1, state.trueTargets.length);
  return {
    step: state.step,
    detections: state.detections.length,
    confirmed,
    energy,
    pending,
    risk,
    detectionRate: detected / targetCount,
    confirmationRate: confirmed / targetCount,
    deadlineMissRate: expired / targetCount,
    communicationAvailability: groundAgents.length === 0 ? 1 : linkedGroundAgents.length / groundAgents.length,
    meanResponseLatency: responseTimes.length === 0 ? 0 : responseTimes.reduce((sum, value) => sum + value, 0) / responseTimes.length
  };
}
