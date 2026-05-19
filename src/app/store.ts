import { create } from "zustand";
import { createInitialState, defaultScenario, scenarioPresets } from "../sim/scenario";
import { advanceSimulation } from "../sim/step";
import { computeMetrics, exportExperiment } from "../sim/metrics";
import type { AgentCounts, Metrics, PolicyName, SimulationState } from "../sim/types";

export type ViewMode = "3d" | "probability" | "risk" | "communication";

type AppStore = {
  state: SimulationState;
  policy: PolicyName;
  viewMode: ViewMode;
  isRunning: boolean;
  speed: number;
  selectedAgentId?: string;
  selectedTaskId?: string;
  metrics: Metrics;
  scenarioId: string;
  agentCounts: AgentCounts;
  setPolicy: (policy: PolicyName) => void;
  setViewMode: (viewMode: ViewMode) => void;
  setSpeed: (speed: number) => void;
  setScenario: (scenarioId: string) => void;
  setAgentCount: (kind: keyof AgentCounts, value: number) => void;
  selectAgent: (id?: string) => void;
  selectTask: (id?: string) => void;
  toggleRun: () => void;
  stepOnce: () => void;
  reset: (seed?: number) => void;
  exportJson: () => string;
};

const initial = createInitialState();

export const useSimStore = create<AppStore>((set, get) => ({
  state: initial,
  policy: "GreedyValue",
  viewMode: "3d",
  isRunning: false,
  speed: 1,
  metrics: computeMetrics(initial),
  scenarioId: defaultScenario.id,
  agentCounts: defaultScenario.agentCounts,
  setPolicy: (policy) => set({ policy }),
  setViewMode: (viewMode) => set({ viewMode }),
  setSpeed: (speed) => set({ speed }),
  setScenario: (scenarioId) => {
    const presetCounts = scenarioPresets.find((scenario) => scenario.id === scenarioId)?.agentCounts ?? get().agentCounts;
    const next = createInitialState({ scenarioId, agentCounts: presetCounts });
    set({
      scenarioId,
      agentCounts: presetCounts,
      state: next,
      metrics: computeMetrics(next),
      isRunning: false,
      selectedAgentId: undefined,
      selectedTaskId: undefined
    });
  },
  setAgentCount: (kind, value) => {
    const bounded = Math.max(0, Math.min(6, Math.round(value)));
    const agentCounts = { ...get().agentCounts, [kind]: bounded };
    const next = createInitialState({ scenarioId: get().scenarioId, seed: get().state.config.seed, agentCounts });
    set({
      agentCounts,
      state: next,
      metrics: computeMetrics(next),
      isRunning: false,
      selectedAgentId: undefined,
      selectedTaskId: undefined
    });
  },
  selectAgent: (id) => set({ selectedAgentId: id, selectedTaskId: undefined }),
  selectTask: (id) => set({ selectedTaskId: id, selectedAgentId: undefined }),
  toggleRun: () => set((current) => ({ isRunning: !current.isRunning })),
  stepOnce: () => {
    const { state, policy } = get();
    if (state.step >= state.config.maxSteps) {
      set({ isRunning: false });
      return;
    }
    const next = advanceSimulation(state, policy);
    set({ state: next, metrics: computeMetrics(next) });
  },
  reset: (seed) => {
    const next = createInitialState({
      scenarioId: get().scenarioId,
      seed: seed ?? get().state.config.seed,
      agentCounts: get().agentCounts
    });
    set({
      state: next,
      metrics: computeMetrics(next),
      isRunning: false,
      selectedAgentId: undefined,
      selectedTaskId: undefined
    });
  },
  exportJson: () => JSON.stringify(exportExperiment(get().state), null, 2)
}));
