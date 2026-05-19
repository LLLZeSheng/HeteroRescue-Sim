export type Vec2 = {
  x: number;
  y: number;
};

export type Vec3 = Vec2 & {
  z: number;
};

export type CellType =
  | "road"
  | "open"
  | "building"
  | "rubble"
  | "water"
  | "fire"
  | "safe_zone";

export type CellState = {
  x: number;
  y: number;
  type: CellType;
  elevation: number;
  buildingHeight: number;
  damageLevel: number;
  targetPrior: number;
  uncertainty: number;
  risk: number;
  traversability: number;
  visibility: number;
  communicationLoss: number;
  searched: boolean;
};

export type AgentKind = "uav" | "ugv" | "quadruped";

export type AgentCounts = {
  uav: number;
  ugv: number;
  quadruped: number;
};

export type AgentStatus =
  | "idle"
  | "moving"
  | "searching"
  | "confirming"
  | "relaying"
  | "returning"
  | "depleted";

export type Agent = {
  id: string;
  kind: AgentKind;
  label: string;
  position: Vec3;
  home: Vec3;
  energy: number;
  maxEnergy: number;
  speed: number;
  sensingRange: number;
  communicationRange: number;
  terrainCapability: number;
  closeSensingAbility: number;
  loadCapacity: number;
  status: AgentStatus;
  targetTaskId?: string;
  path: Vec3[];
  completedTasks: number;
  riskExposure: number;
  distanceTravelled: number;
};

export type TrueTarget = {
  id: string;
  position: Vec3;
  priority: number;
  deadlineStep: number;
  status: "hidden" | "suspected" | "confirmed" | "rescued" | "expired";
};

export type Detection = {
  id: string;
  sourceAgentId: string;
  position: Vec3;
  confidence: number;
  timestamp: number;
  isTruePositiveHidden: boolean;
  trueTargetId?: string;
};

export type TaskType = "search" | "confirm" | "supply" | "relay" | "clear_path";
export type TaskStatus = "pending" | "assigned" | "in_progress" | "completed" | "expired" | "failed";

export type RescueTask = {
  id: string;
  type: TaskType;
  position: Vec3;
  priority: number;
  confidence: number;
  risk: number;
  traversability: number;
  deadlineStep: number;
  createdStep: number;
  sourceAgentId?: string;
  assignedAgentId?: string;
  status: TaskStatus;
  isTruePositiveHidden?: boolean;
  trueTargetId?: string;
};

export type DisasterEvent = {
  id: string;
  step: number;
  type: "aftershock" | "smoke" | "road_blockage" | "fire_growth" | "survivor_signal";
  position: Vec2;
  radius: number;
  magnitude: number;
  description: string;
};

export type ScenarioConfig = {
  id: string;
  name: string;
  description: string;
  researchGoal: string;
  seed: number;
  width: number;
  height: number;
  cellSizeMeters: number;
  maxSteps: number;
  numTargets: number;
  agentCounts: AgentCounts;
};

export type PolicyName = "GreedyValue" | "NearestFeasible" | "RiskAware" | "ExternalPolicy";

export type Metrics = {
  detectionRate: number;
  confirmationRate: number;
  falsePositiveWorkload: number;
  meanDetectionTime: number;
  meanConfirmationTime: number;
  deadlineMissRate: number;
  totalEnergyCost: number;
  riskExposure: number;
  responseLatency: number;
  communicationAvailability: number;
  completedTasks: number;
  pendingTasks: number;
};

export type TimelinePoint = {
  step: number;
  detections: number;
  confirmed: number;
  energy: number;
  pending: number;
  risk: number;
  detectionRate: number;
  confirmationRate: number;
  deadlineMissRate: number;
  communicationAvailability: number;
  meanResponseLatency: number;
};

export type SimulationState = {
  config: ScenarioConfig;
  step: number;
  cells: CellState[];
  agents: Agent[];
  trueTargets: TrueTarget[];
  detections: Detection[];
  tasks: RescueTask[];
  events: DisasterEvent[];
  processedEventIds: string[];
  timeline: TimelinePoint[];
};
