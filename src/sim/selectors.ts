import { distance2, keyFor } from "./math";
import type { Agent, CellState, RescueTask, SimulationState, TrueTarget, Vec2 } from "./types";

export function cellAt(state: SimulationState, x: number, y: number): CellState | undefined {
  const ix = Math.max(0, Math.min(state.config.width - 1, Math.round(x)));
  const iy = Math.max(0, Math.min(state.config.height - 1, Math.round(y)));
  return state.cells[iy * state.config.width + ix];
}

export function cellsInRadius(state: SimulationState, center: Vec2, radius: number): CellState[] {
  const minX = Math.max(0, Math.floor(center.x - radius));
  const maxX = Math.min(state.config.width - 1, Math.ceil(center.x + radius));
  const minY = Math.max(0, Math.floor(center.y - radius));
  const maxY = Math.min(state.config.height - 1, Math.ceil(center.y + radius));
  const cells: CellState[] = [];
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      if (distance2(center, { x, y }) <= radius) {
        const cell = cellAt(state, x, y);
        if (cell) cells.push(cell);
      }
    }
  }
  return cells;
}

export function findNearestReachableCell(state: SimulationState, agent: Agent, target: Vec2): CellState {
  const direct = cellAt(state, target.x, target.y);
  if (direct && canTraverse(agent, direct)) return direct;
  const candidates = cellsInRadius(state, target, 5)
    .filter((cell) => canTraverse(agent, cell))
    .sort((a, b) => distance2(a, target) - distance2(b, target));
  return candidates[0] ?? direct ?? state.cells[0];
}

export function canTraverse(agent: Agent, cell: CellState): boolean {
  if (agent.kind === "uav") return cell.type !== "fire";
  if (cell.type === "fire" || cell.type === "water") return false;
  if (cell.type === "building") return agent.kind === "quadruped" && cell.traversability <= agent.terrainCapability + 0.08;
  return cell.traversability <= agent.terrainCapability + (agent.kind === "quadruped" ? 0.08 : 0);
}

export function activeConfirmTasks(state: SimulationState): RescueTask[] {
  return state.tasks.filter((task) => task.type === "confirm" && (task.status === "pending" || task.status === "assigned"));
}

export function confirmedTargets(state: SimulationState): TrueTarget[] {
  return state.trueTargets.filter((target) => target.status === "confirmed" || target.status === "rescued");
}

export function detectionKeys(state: SimulationState): Set<string> {
  return new Set(state.detections.map((d) => keyFor(d.position.x, d.position.y)));
}
