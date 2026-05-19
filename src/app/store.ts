import { create } from "zustand";
import { createInitialState } from "../sim/scenario";
import { advanceSimulation } from "../sim/step";
import { computeMetrics, exportExperiment } from "../sim/metrics";
import type { Metrics, PolicyName, SimulationState } from "../sim/types";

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
  setPolicy: (policy: PolicyName) => void;
  setViewMode: (viewMode: ViewMode) => void;
  setSpeed: (speed: number) => void;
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
  setPolicy: (policy) => set({ policy }),
  setViewMode: (viewMode) => set({ viewMode }),
  setSpeed: (speed) => set({ speed }),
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
    const next = createInitialState(seed ?? get().state.config.seed);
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
