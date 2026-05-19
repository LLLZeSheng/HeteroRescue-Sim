import { SeededRandom } from "./random";
import { clamp, distance2 } from "./math";
import type { Agent, AgentCounts, CellState, DisasterEvent, ScenarioConfig, SimulationState, TrueTarget, Vec2 } from "./types";

type ScenarioPreset = ScenarioConfig & {
  quakeCenter: Vec2;
  safeZone: { x: number; y: number; w: number; h: number };
  roads: {
    vertical: number[];
    horizontal: number[];
    diagonal?: Array<{ from: Vec2; to: Vec2; width: number }>;
  };
  fireCenters: Vec2[];
  waterBand?: "south" | "east" | "none";
  buildingCount: number;
  densityBias: "downtown" | "suburban" | "industrial";
  initialEvents: DisasterEvent[];
};

export const scenarioPresets: ScenarioPreset[] = [
  {
    id: "urban-earthquake-001",
    name: "Urban Earthquake Core",
    description: "Dense urban blocks around a central collapse field with fire, smoke, and blocked arterial roads.",
    researchGoal: "Evaluate search-confirm task allocation under high clutter, false positives, and UAV relay constraints.",
    seed: 42,
    width: 64,
    height: 64,
    cellSizeMeters: 10,
    maxSteps: 260,
    numTargets: 10,
    agentCounts: { uav: 2, ugv: 2, quadruped: 1 },
    quakeCenter: { x: 39, y: 29 },
    safeZone: { x: 2, y: 2, w: 8, h: 11 },
    roads: { vertical: [8, 30, 48], horizontal: [13, 38, 54] },
    fireCenters: [
      { x: 46, y: 18 },
      { x: 23, y: 47 }
    ],
    waterBand: "none",
    buildingCount: 34,
    densityBias: "downtown",
    initialEvents: [
      {
        id: "E-1",
        step: 38,
        type: "smoke",
        position: { x: 45, y: 19 },
        radius: 7,
        magnitude: 0.24,
        description: "Smoke plume expands near the damaged commercial block."
      },
      {
        id: "E-2",
        step: 78,
        type: "aftershock",
        position: { x: 36, y: 30 },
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
        step: 168,
        type: "survivor_signal",
        position: { x: 20, y: 45 },
        radius: 5,
        magnitude: 0.28,
        description: "Weak acoustic signal raises local survivor probability."
      }
    ]
  },
  {
    id: "hillside-landslide-002",
    name: "Hillside Landslide Corridor",
    description: "A suburban hillside corridor with elevation gradient, mud flow, sparse buildings, and broken roads.",
    researchGoal: "Test terrain-aware mobility decisions and the value of quadruped robots in difficult ground access.",
    seed: 84,
    width: 70,
    height: 58,
    cellSizeMeters: 12,
    maxSteps: 240,
    numTargets: 8,
    agentCounts: { uav: 2, ugv: 1, quadruped: 2 },
    quakeCenter: { x: 42, y: 34 },
    safeZone: { x: 2, y: 6, w: 9, h: 12 },
    roads: {
      vertical: [10, 33],
      horizontal: [18, 43],
      diagonal: [{ from: { x: 4, y: 50 }, to: { x: 62, y: 12 }, width: 1.4 }]
    },
    fireCenters: [{ x: 52, y: 20 }],
    waterBand: "south",
    buildingCount: 22,
    densityBias: "suburban",
    initialEvents: [
      {
        id: "E-1",
        step: 44,
        type: "road_blockage",
        position: { x: 34, y: 33 },
        radius: 6,
        magnitude: 0.42,
        description: "Mud and debris sever the hillside connector road."
      },
      {
        id: "E-2",
        step: 92,
        type: "survivor_signal",
        position: { x: 51, y: 26 },
        radius: 7,
        magnitude: 0.26,
        description: "Intermittent phone signal appears near a damaged residential cluster."
      },
      {
        id: "E-3",
        step: 138,
        type: "aftershock",
        position: { x: 45, y: 38 },
        radius: 8,
        magnitude: 0.16,
        description: "Slope instability worsens traversability in the upper corridor."
      }
    ]
  },
  {
    id: "industrial-fire-003",
    name: "Industrial Fire Perimeter",
    description: "Industrial park with warehouses, toxic smoke pockets, water barriers, and long perimeter roads.",
    researchGoal: "Evaluate risk-aware task allocation when communication and visibility degrade around hazardous zones.",
    seed: 126,
    width: 66,
    height: 62,
    cellSizeMeters: 10,
    maxSteps: 250,
    numTargets: 7,
    agentCounts: { uav: 3, ugv: 2, quadruped: 1 },
    quakeCenter: { x: 45, y: 24 },
    safeZone: { x: 3, y: 47, w: 10, h: 11 },
    roads: { vertical: [12, 36, 55], horizontal: [12, 31, 50] },
    fireCenters: [
      { x: 44, y: 18 },
      { x: 50, y: 28 },
      { x: 31, y: 34 }
    ],
    waterBand: "east",
    buildingCount: 26,
    densityBias: "industrial",
    initialEvents: [
      {
        id: "E-1",
        step: 32,
        type: "fire_growth",
        position: { x: 47, y: 23 },
        radius: 8,
        magnitude: 0.25,
        description: "Fire expands through the central warehouse yard."
      },
      {
        id: "E-2",
        step: 72,
        type: "smoke",
        position: { x: 40, y: 30 },
        radius: 10,
        magnitude: 0.28,
        description: "Toxic smoke reduces UAV observation quality and radio links."
      },
      {
        id: "E-3",
        step: 116,
        type: "survivor_signal",
        position: { x: 25, y: 19 },
        radius: 5,
        magnitude: 0.22,
        description: "Weak thermal signature is observed near a storage annex."
      }
    ]
  }
];

export const defaultScenario = scenarioPresets[0];

type InitialStateOptions = {
  scenarioId?: string;
  seed?: number;
  agentCounts?: AgentCounts;
};

type BuildingBlock = {
  x: number;
  y: number;
  w: number;
  h: number;
  height: number;
  damage: number;
};

export function createInitialState(options: number | InitialStateOptions = {}): SimulationState {
  const normalized = typeof options === "number" ? { seed: options } : options;
  const preset = scenarioPresets.find((scenario) => scenario.id === normalized.scenarioId) ?? defaultScenario;
  const config: ScenarioConfig = {
    ...preset,
    seed: normalized.seed ?? preset.seed,
    agentCounts: normalized.agentCounts ?? preset.agentCounts
  };
  const rng = new SeededRandom(config.seed);
  const buildings = makeBuildings(rng, preset);
  const cells = makeCells(rng, preset, config, buildings);
  const trueTargets = makeTargets(rng, config, cells);
  const agents = makeAgents(config.agentCounts, preset.safeZone);

  return {
    config,
    step: 0,
    cells,
    agents,
    trueTargets,
    detections: [],
    tasks: [],
    events: preset.initialEvents.map((event) => ({ ...event })),
    processedEventIds: [],
    timeline: []
  };
}

function makeBuildings(rng: SeededRandom, preset: ScenarioPreset): BuildingBlock[] {
  const blocks: BuildingBlock[] = [];
  let attempts = 0;
  while (blocks.length < preset.buildingCount && attempts < preset.buildingCount * 6) {
    attempts += 1;
    const industrial = preset.densityBias === "industrial";
    const w = industrial ? rng.int(5, 11) : rng.int(3, preset.densityBias === "downtown" ? 8 : 6);
    const h = industrial ? rng.int(4, 10) : rng.int(3, preset.densityBias === "downtown" ? 8 : 6);
    const x = rng.int(12, preset.width - w - 4);
    const y = rng.int(4, preset.height - h - 4);
    if (isRoadLike({ x, y }, preset) || isRoadLike({ x: x + w, y: y + h }, preset)) continue;
    if (insideRect({ x, y }, preset.safeZone) || insideRect({ x: x + w, y: y + h }, preset.safeZone)) continue;
    if (blocks.some((b) => rectanglesOverlap({ x, y, w, h }, b))) continue;
    const damageCenter = distance2({ x: x + w / 2, y: y + h / 2 }, preset.quakeCenter);
    const densityDamage = preset.densityBias === "industrial" ? 0.1 : 0;
    const damage = clamp(0.82 - damageCenter / 44 + densityDamage + rng.between(-0.16, 0.22));
    blocks.push({ x, y, w, h, height: rng.int(industrial ? 2 : 3, industrial ? 5 : 10), damage });
  }
  return blocks;
}

function makeCells(rng: SeededRandom, preset: ScenarioPreset, config: ScenarioConfig, buildings: BuildingBlock[]): CellState[] {
  const cells: CellState[] = [];

  for (let y = 0; y < config.height; y += 1) {
    for (let x = 0; x < config.width; x += 1) {
      const point = { x, y };
      const building = buildings.find((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
      const quakeDistance = distance2(point, preset.quakeCenter);
      const road = isRoadLike(point, preset);
      const safe = insideRect(point, preset.safeZone);
      const fire = preset.fireCenters.some((center) => distance2(point, center) < 3.8 + rng.between(-0.4, 0.7));
      const water =
        (preset.waterBand === "south" && y > config.height - 8 && x > config.width * 0.36 && rng.next() > 0.28) ||
        (preset.waterBand === "east" && x > config.width - 8 && y > 8 && rng.next() > 0.2);
      const landslide = preset.id.includes("landslide") && y > 22 && x > 22 && Math.abs(y - (58 - x * 0.65)) < 6 + rng.between(-2, 2);
      const rubble =
        !road &&
        !safe &&
        !water &&
        (landslide || quakeDistance < 9 + rng.between(-2, 4) || (building && building.damage > 0.65 && rng.next() > 0.38));

      let type: CellState["type"] = "open";
      if (safe) type = "safe_zone";
      else if (fire) type = "fire";
      else if (water) type = "water";
      else if (rubble) type = "rubble";
      else if (building) type = "building";
      else if (road) type = "road";

      const slope = preset.id.includes("landslide") ? clamp((y / config.height) * 0.34 + (x / config.width) * 0.18) : 0;
      const damageLevel = building?.damage ?? (rubble ? rng.between(0.52, 0.96) : clamp(0.48 - quakeDistance / 76 + slope));
      const baseRisk = type === "fire" ? 0.92 : type === "rubble" ? 0.58 : type === "building" ? 0.28 : type === "water" ? 0.42 : 0.1;
      const traversability =
        type === "road"
          ? rng.between(0.04, 0.2)
          : type === "safe_zone"
            ? rng.between(0.02, 0.12)
            : type === "rubble"
              ? rng.between(0.64, 0.97)
              : type === "building"
                ? rng.between(0.5, 0.84)
                : type === "water" || type === "fire"
                  ? rng.between(0.82, 1)
                  : rng.between(0.18, 0.45) + slope * 0.35;

      const targetPrior = clamp(
        (type === "rubble" ? 0.55 : type === "building" ? 0.34 : type === "road" ? 0.08 : type === "water" ? 0.03 : 0.15) +
          damageLevel * 0.3 +
          (preset.densityBias === "industrial" && type === "building" ? 0.08 : 0) +
          rng.between(-0.08, 0.08)
      );

      cells.push({
        x,
        y,
        type,
        elevation: clamp(slope + rng.between(0, 0.14) + (type === "rubble" ? 0.08 : 0), 0, 1),
        buildingHeight: building ? building.height * (1 - damageLevel * 0.42) : 0,
        damageLevel,
        targetPrior: safe ? 0 : targetPrior,
        uncertainty: safe ? 0.05 : rng.between(0.72, 1),
        risk: clamp(baseRisk + damageLevel * 0.28 + slope * 0.22 + rng.between(-0.06, 0.08)),
        traversability: clamp(traversability),
        visibility: clamp(0.96 - (type === "fire" ? 0.5 : 0) - (type === "building" ? 0.16 : 0) - damageLevel * 0.12),
        communicationLoss: clamp((building ? 0.32 : 0.08) + damageLevel * 0.24 + (type === "fire" ? 0.22 : 0)),
        searched: false
      });
    }
  }
  return cells;
}

function makeTargets(rng: SeededRandom, config: ScenarioConfig, cells: CellState[]): TrueTarget[] {
  const targetCandidates = cells
    .filter((c) => c.type === "rubble" || c.type === "building")
    .sort((a, b) => b.targetPrior - a.targetPrior)
    .slice(0, 260);
  const trueTargets: TrueTarget[] = [];
  for (let i = 0; i < config.numTargets; i += 1) {
    const cell = rng.pick(targetCandidates);
    trueTargets.push({
      id: `T-${i + 1}`,
      position: { x: cell.x, y: cell.y, z: cell.type === "building" ? 1 : 0 },
      priority: rng.between(0.55, 1),
      deadlineStep: rng.int(Math.round(config.maxSteps * 0.38), Math.round(config.maxSteps * 0.9)),
      status: "hidden"
    });
  }
  return trueTargets;
}

function makeAgents(counts: AgentCounts, safeZone: ScenarioPreset["safeZone"]): Agent[] {
  const agents: Agent[] = [];
  let index = 1;
  for (let i = 0; i < counts.uav; i += 1) {
    agents.push(makeAgent(`UAV-${i + 1}`, "uav", `UAV ${String.fromCharCode(65 + i)}`, { x: safeZone.x + 2 + i * 1.5, y: safeZone.y + 2, z: 8 }));
  }
  for (let i = 0; i < counts.ugv; i += 1) {
    agents.push(makeAgent(`UGV-${i + 1}`, "ugv", `UGV ${index++}`, { x: safeZone.x + 2 + i * 1.4, y: safeZone.y + safeZone.h - 2, z: 0 }));
  }
  for (let i = 0; i < counts.quadruped; i += 1) {
    agents.push(makeAgent(`QUAD-${i + 1}`, "quadruped", `Quadruped ${i + 1}`, { x: safeZone.x + 4 + i * 1.2, y: safeZone.y + safeZone.h - 3, z: 0 }));
  }
  return agents;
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

function isRoadLike(point: Vec2, preset: ScenarioPreset) {
  const gridRoad =
    preset.roads.vertical.some((x) => Math.abs(point.x - x) <= 1) ||
    preset.roads.horizontal.some((y) => Math.abs(point.y - y) <= 1);
  const diagonalRoad =
    preset.roads.diagonal?.some((road) => pointToSegmentDistance(point, road.from, road.to) <= road.width) ?? false;
  return gridRoad || diagonalRoad;
}

function pointToSegmentDistance(point: Vec2, a: Vec2, b: Vec2) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0) return distance2(point, a);
  const t = clamp(((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSq);
  return distance2(point, { x: a.x + t * dx, y: a.y + t * dy });
}

function insideRect(point: Vec2, rect: ScenarioPreset["safeZone"]) {
  return point.x >= rect.x && point.x < rect.x + rect.w && point.y >= rect.y && point.y < rect.y + rect.h;
}

function rectanglesOverlap(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) {
  return a.x < b.x + b.w + 1 && a.x + a.w + 1 > b.x && a.y < b.y + b.h + 1 && a.y + a.h + 1 > b.y;
}
