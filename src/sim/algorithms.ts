import type { Agent, PolicyName, RescueTask, SimulationState, Vec3 } from "./types";

export type AssignmentDecision = {
  agentId: string;
  taskId: string;
  reason?: string;
};

export type MotionDecision = {
  agentId: string;
  target: Vec3;
  reason?: string;
};

export type AlgorithmContext = {
  state: SimulationState;
  availableAgents: Agent[];
  pendingTasks: RescueTask[];
};

export type DecisionAlgorithm = {
  name: PolicyName;
  description: string;
  decideAssignments: (context: AlgorithmContext) => AssignmentDecision[];
  decideMotion?: (context: AlgorithmContext, agent: Agent) => MotionDecision | undefined;
};

export const externalAlgorithmTemplate: DecisionAlgorithm = {
  name: "ExternalPolicy",
  description:
    "Placeholder interface for external task allocation and motion planning algorithms. Replace decideAssignments with algorithm output.",
  decideAssignments: () => []
};
