import { distance2 } from "./math";
import { activeConfirmTasks, canTraverse, cellAt } from "./selectors";
import type { Agent, PolicyName, RescueTask, SimulationState } from "./types";
import { externalAlgorithmTemplate, type AlgorithmContext, type AssignmentDecision, type DecisionAlgorithm } from "./algorithms";

export function assignTasks(state: SimulationState, policy: PolicyName): AssignmentDecision[] {
  const tasks = activeConfirmTasks(state)
    .filter((task) => !task.assignedAgentId)
    .sort((a, b) => scoreTask(b, state.step) - scoreTask(a, state.step));
  const availableAgents = state.agents.filter((agent) => agent.kind !== "uav" && agent.energy > 8 && !agent.targetTaskId);
  const algorithm = getDecisionAlgorithm(policy);
  return algorithm.decideAssignments({ state, availableAgents, pendingTasks: tasks });
}

export function getDecisionAlgorithm(policy: PolicyName): DecisionAlgorithm {
  if (policy === "ExternalPolicy") return externalAlgorithmTemplate;
  return builtinAlgorithms[policy];
}

const builtinAlgorithms: Record<Exclude<PolicyName, "ExternalPolicy">, DecisionAlgorithm> = {
  GreedyValue: {
    name: "GreedyValue",
    description: "Centralized baseline that maximizes task priority and confidence while penalizing travel, terrain, and energy costs.",
    decideAssignments: (context) => runBuiltinAssignment(context, "GreedyValue")
  },
  NearestFeasible: {
    name: "NearestFeasible",
    description: "Baseline that assigns each task to the nearest platform that can physically reach it.",
    decideAssignments: (context) => runBuiltinAssignment(context, "NearestFeasible")
  },
  RiskAware: {
    name: "RiskAware",
    description: "Risk-constrained heuristic that favors capable platforms and avoids high-risk exposure when possible.",
    decideAssignments: (context) => runBuiltinAssignment(context, "RiskAware")
  }
};

function runBuiltinAssignment(context: AlgorithmContext, policy: Exclude<PolicyName, "ExternalPolicy">): AssignmentDecision[] {
  const assignments: AssignmentDecision[] = [];
  const usedAgents = new Set<string>();

  for (const task of context.pendingTasks) {
    const candidates = context.availableAgents.filter((agent) => {
      if (usedAgents.has(agent.id)) return false;
      const cell = cellAt(context.state, task.position.x, task.position.y);
      return cell ? canTraverse(agent, cell) || agent.kind === "quadruped" : false;
    });
    if (candidates.length === 0) continue;
    const agent = chooseAgent(candidates, task, policy);
    assignments.push({ agentId: agent.id, taskId: task.id, reason: policy });
    usedAgents.add(agent.id);
  }

  return assignments;
}

function scoreTask(task: RescueTask, step: number) {
  const urgency = Math.max(0, 1 - (task.deadlineStep - step) / Math.max(1, task.deadlineStep - task.createdStep));
  return task.priority * 1.4 + task.confidence + urgency * 0.8 - task.risk * 0.35;
}

function chooseAgent(agents: Agent[], task: RescueTask, policy: PolicyName): Agent {
  if (policy === "NearestFeasible") {
    return [...agents].sort((a, b) => distance2(a.position, task.position) - distance2(b.position, task.position))[0];
  }

  if (policy === "RiskAware") {
    return [...agents].sort((a, b) => riskAwareCost(a, task) - riskAwareCost(b, task))[0];
  }

  return [...agents].sort((a, b) => greedyCost(a, task) - greedyCost(b, task))[0];
}

function greedyCost(agent: Agent, task: RescueTask) {
  const travel = distance2(agent.position, task.position) / agent.speed;
  const terrainPenalty = Math.max(0, task.traversability - agent.terrainCapability) * 12;
  return travel + terrainPenalty + (1 - agent.closeSensingAbility) * 3 - task.priority * 2;
}

function riskAwareCost(agent: Agent, task: RescueTask) {
  const sensitivity = agent.kind === "quadruped" ? 0.72 : 1.15;
  return greedyCost(agent, task) + task.risk * sensitivity * 10 + (agent.energy < agent.maxEnergy * 0.28 ? 8 : 0);
}
