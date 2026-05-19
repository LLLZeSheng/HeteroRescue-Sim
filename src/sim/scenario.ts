import { SeededRandom } from "./random";
import { clamp, distance2 } from "./math";
import type { Agent, CellState, DisasterEvent, ScenarioConfig, SimulationState, TrueTarget } from "./types";

export const defaultScenario: ScenarioConfig = {
  id: "urban-earthquake-001",
  seed: 42,
  width: 60,
  height: 60,
  cellSizeMeters: 10,
  maxSteps: 240,
  numTargets: 9
};

type BuildingBlock = {
  x: number;
  y: number;
  w: number;
  h: number;
  height: number;
  damage: number;
};

function nearRoad(x: number, y: number) {
  return Math.abs(x - 8) <= 1 || Math.abs(x - 30) <= 1 || Math.abs(y - 14) <= 1 || Math.abs(y - 38) <= 1;
}

function makeBuildings(rng: SeededRandom): BuildingBlock[] {
  const blocks: BuildingBlock[] = [];
  for (let i = 0; i < 28; i += 1) {
    const w = rng.int(3, 8);
    const h = rng.int(3, 8);
    const x = rng.int(11, 54 - w);
    const y = rng.int(4, 55 - h);
    if (nearRoad(x, y) || nearRoad(x + w, y + h)) continue;
    const damageCenter = distance2({ x: x + w / 2, y: y + h / 2 }, { x: 37, y: 27 });
    const damage = clamp(0.85 - damageCenter / 42 + rng.between(-0.18, 0.22));
    blocks.push({ x, y, w, h, height: rng.int(2, 9), damage });
  }
  return blocks;
}

export function createInitialState(seed = defaultScenario.seed): SimulationState {
  const config = { ...defaultScenario, seed };
  const rng = new SeededRandom(seed);
  const buildings = makeBuildings(rng);
  const cells: CellState[] = [];

  for (let y = 0; y < config.height; y += 1) {
    for (let x = 0; x < config.width; x += 1) {
      const building = buildings.find((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
      const quakeDistance = distance2({ x, y }, { x: 37, y: 27 });
      const road = nearRoad(x, y);
      const safe = x < 7 && y < 10;
      const fire = distance2({ x, y }, { x: 43, y: 18 }) < 4 || distance2({ x, y }, { x: 23, y: 46 }) < 3;
      const water = y > 49 && x > 35 && rng.next() > 0.5;
      const rubble =
        !road &&
        !safe &&
        (quakeDistance < 10 + rng.between(-2, 3) || (building && building.damage > 0.68 && rng.next() > 0.42));
      let type: CellState["type"] = "open";
      if (safe) type = "safe_zone";
      else if (fire) type = "fire";
      else if (water) type = "water";
      else if (rubble) type = "rubble";
      else if (building) type = "building";
      else if (road) type = "road";

      const damageLevel = building?.damage ?? (rubble ? rng.between(0.55, 0.95) : clamp(0.5 - quakeDistance / 70));
      const baseRisk = type === "fire" ? 0.92 : type === "rubble" ? 0.58 : type === "building" ? 0.28 : 0.1;
      const traversability =
        type === "road"
          ? rng.between(0.05, 0.2)
          : type === "safe_zone"
            ? rng.between(0.02, 0.12)
            : type === "rubble"
              ? rng.between(0.68, 0.96)
              : type === "building"
                ? rng.between(0.52, 0.82)
                : type === "water" || type === "fire"
                  ? rng.between(0.8, 1)
                  : rng.between(0.2, 0.45);

      const targetPrior = clamp(
        (type === "rubble" ? 0.55 : type === "building" ? 0.34 : type === "road" ? 0.1 : 0.16) +
          damageLevel * 0.28 +
          rng.between(-0.08, 0.08)
      );

      cells.push({
        x,
        y,
        type,
        elevation: clamp(rng.between(0, 0.18) + (y > 45 ? 0.08 : 0), 0, 1),
        buildingHeight: building ? building.height * (1 - damageLevel * 0.45) : 0,
        damageLevel,
        targetPrior: safe ? 0 : targetPrior,
        uncertainty: safe ? 0.05 : rng.between(0.72, 1),
        risk: clamp(baseRisk + damageLevel * 0.28 + rng.between(-0.06, 0.08)),
        traversability,
        visibility: clamp(0.96 - (type === "fire" ? 0.5 : 0) - (type === "building" ? 0.18 : 0) - damageLevel * 0.12),
        communicationLoss: clamp((building ? 0.32 : 0.08) + damageLevel * 0.24),
        searched: false
      });
    }
  }

  const targetCandidates = cells
    .filter((c) => c.type === "rubble" || c.type === "building")
    .sort((a, b) => b.targetPrior - a.targetPrior)
    .slice(0, 220);
  const trueTargets: TrueTarget[] = [];
  for (let i = 0; i < config.numTargets; i += 1) {
    const cell = rng.pick(targetCandidates);
    trueTargets.push({
      id: `T-${i + 1}`,
      position: { x: cell.x, y: cell.y, z: cell.type === "building" ? 1 : 0 },
      priority: rng.between(0.55, 1),
      deadlineStep: rng.int(92, 210),
      status: "hidden"
    });
  }

  const agents: Agent[] = [
    makeAgent("UAV-1", "uav", "UAV Alpha", { x: 4, y: 4, z: 8 }),
    makeAgent("UAV-2", "uav", "UAV Bravo", { x: 6, y: 6, z: 8 }),
    makeAgent("UGV-1", "ugv", "UGV Rescue", { x: 3, y: 8, z: 0 }),
    makeAgent("UGV-2", "ugv", "UGV Cargo", { x: 5, y: 8, z: 0 }),
    makeAgent("QUAD-1", "quadruped", "Quadruped Scout", { x: 4, y: 9, z: 0 })
  ];

  const events: DisasterEvent[] = [
    {
      id: "E-1",
      step: 38,
      type: "smoke",
      position: { x: 42, y: 19 },
      radius: 7,
      magnitude: 0.22,
      description: "Smoke plume expands near the damaged commercial block."
    },
    {
      id: "E-2",
      step: 78,
      type: "aftershock",
      position: { x: 34, y: 29 },
      radius: 9,
      magnitude: 0.18,
      description: "Aftershock increases collapse risk in the central rubble field."
    },
    {
      id: "E-3",
      step: 126,
      type: "road_blockage",
      position: { x: 30, y: 38 },
      radius: 4,
      magnitude: 0.35,
      description: "Secondary debris blocks the north-south access road."
    },
    {
      id: "E-4",
      step: 162,
      type: "survivor_signal",
      position: { x: 20, y: 44 },
      radius: 5,
      magnitude: 0.28,
      description: "Weak acoustic signal raises local survivor probability."
    }
  ];

  return {
    config,
    step: 0,
    cells,
    agents,
    trueTargets,
    detections: [],
    tasks: [],
    events,
    processedEventIds: [],
    timeline: []
  };
}

function makeAgent(id: string, kind: Agent["kind"], label: string, position: Agent["position"]): Agent {
  const table = {
    uav: { energy: 120, speed: 2.6, sensing: 5.5, comm: 17, terrain: 1, close: 0.25, load: 0.1 },
    ugv: { energy: 150, speed: 1.35, sensing: 1.7, comm: 10, terrain: 0.56, close: 0.55, load: 1 },
    quadruped: { energy: 118, speed: 1.05, sensing: 1.5, comm: 9, terrain: 0.88, close: 0.9, load: 0.45 }
  }[kind];

  return {
    id,
    kind,
    label,
    position,
    home: position,
    energy: table.energy,
    maxEnergy: table.energy,
    speed: table.speed,
    sensingRange: table.sensing,
    communicationRange: table.comm,
    terrainCapability: table.terrain,
    closeSensingAbility: table.close,
    loadCapacity: table.load,
    status: "idle",
    path: [position],
    completedTasks: 0,
    riskExposure: 0,
    distanceTravelled: 0
  };
}
