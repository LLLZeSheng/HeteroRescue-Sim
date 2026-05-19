import { useEffect } from "react";
import {
  Activity,
  BarChart3,
  Box,
  Download,
  Layers3,
  Pause,
  Play,
  Radar,
  RotateCcw,
  Satellite,
  ShieldAlert,
  StepForward
} from "lucide-react";
import { useSimStore, type ViewMode } from "./store";
import { Scene3D } from "../render/Scene3D";
import { Map2D } from "../render/Map2D";
import { MetricCard, MetricsPanel } from "../components/MetricsPanel";
import { AgentList } from "../components/AgentList";
import { TaskList } from "../components/TaskList";
import { Timeline } from "../components/Timeline";
import { MetricTrends } from "../components/MetricTrends";
import { getDecisionAlgorithm } from "../sim/policies";
import { scenarioPresets } from "../sim/scenario";
import type { AgentCounts, PolicyName } from "../sim/types";

const policies: PolicyName[] = ["GreedyValue", "NearestFeasible", "RiskAware", "ExternalPolicy"];

const viewButtons: Array<{ mode: ViewMode; label: string; icon: typeof Box }> = [
  { mode: "3d", label: "3D", icon: Box },
  { mode: "probability", label: "Prior", icon: Radar },
  { mode: "risk", label: "Risk", icon: ShieldAlert },
  { mode: "communication", label: "Comms", icon: Satellite }
];

export function App() {
  const {
    state,
    metrics,
    policy,
    viewMode,
    isRunning,
    speed,
    scenarioId,
    agentCounts,
    toggleRun,
    stepOnce,
    reset,
    setPolicy,
    setViewMode,
    setSpeed,
    setScenario,
    setAgentCount,
    exportJson
  } = useSimStore();
  const algorithm = getDecisionAlgorithm(policy);

  useEffect(() => {
    if (!isRunning) return;
    const interval = window.setInterval(() => {
      useSimStore.getState().stepOnce();
    }, Math.max(80, 520 / speed));
    return () => window.clearInterval(interval);
  }, [isRunning, speed]);

  const exportResult = () => {
    const blob = new Blob([exportJson()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${state.config.id}-${policy}-seed-${state.config.seed}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <Layers3 size={22} />
          <div>
            <strong>HeteroRescue-Sim</strong>
            <span>Research-grade heterogeneous rescue simulation</span>
          </div>
        </div>

        <div className="toolbar-group">
          <label>
            Scenario
            <select value={scenarioId} onChange={(event) => setScenario(event.target.value)}>
              {scenarioPresets.map((scenario) => (
                <option value={scenario.id} key={scenario.id}>
                  {scenario.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Policy
            <select value={policy} onChange={(event) => setPolicy(event.target.value as PolicyName)}>
              {policies.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label>
            Speed
            <input
              type="range"
              min="0.5"
              max="4"
              step="0.5"
              value={speed}
              onChange={(event) => setSpeed(Number(event.target.value))}
            />
          </label>
        </div>

        <div className="toolbar-group controls">
          <button type="button" onClick={toggleRun} title={isRunning ? "Pause" : "Play"}>
            {isRunning ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <button type="button" onClick={stepOnce} title="Step">
            <StepForward size={18} />
          </button>
          <button type="button" onClick={() => reset()} title="Reset">
            <RotateCcw size={18} />
          </button>
          <button type="button" onClick={exportResult} title="Export JSON">
            <Download size={18} />
          </button>
        </div>
      </header>

      <main className="workspace">
        <aside className="left-panel">
          <section className="panel-block">
            <div className="section-title">Layers</div>
            <div className="segmented">
              {viewButtons.map(({ mode, label, icon: Icon }) => (
                <button
                  key={mode}
                  type="button"
                  className={viewMode === mode ? "active" : ""}
                  onClick={() => setViewMode(mode)}
                  title={label}
                >
                  <Icon size={16} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </section>
          <section className="panel-block">
            <div className="section-title">Fleet Configuration</div>
            <AgentStepper label="UAV" kind="uav" value={agentCounts.uav} setAgentCount={setAgentCount} />
            <AgentStepper label="UGV" kind="ugv" value={agentCounts.ugv} setAgentCount={setAgentCount} />
            <AgentStepper label="Quadruped" kind="quadruped" value={agentCounts.quadruped} setAgentCount={setAgentCount} />
          </section>
          <AgentList />
          <TaskList />
        </aside>

        <section className="main-view">
          <div className="viewport">
            {viewMode === "3d" ? <Scene3D /> : <Map2D mode={viewMode} />}
            <div className="scene-hud">
              <MetricCard label="Step" value={`${state.step}/${state.config.maxSteps}`} />
              <MetricCard label="Detected" value={`${Math.round(metrics.detectionRate * 100)}%`} />
              <MetricCard label="Confirmed" value={`${Math.round(metrics.confirmationRate * 100)}%`} />
              <MetricCard label="Energy" value={metrics.totalEnergyCost.toFixed(1)} />
            </div>
          </div>
          <Timeline />
        </section>

        <aside className="right-panel">
          <section className="panel-block scenario-card">
            <div className="section-title">
              <Activity size={16} />
              Scenario
            </div>
            <p className="scenario-description">{state.config.description}</p>
            <dl>
              <dt>Goal</dt>
              <dd>{state.config.researchGoal}</dd>
              <dt>Seed</dt>
              <dd>{state.config.seed}</dd>
              <dt>Grid</dt>
              <dd>
                {state.config.width} x {state.config.height}
              </dd>
              <dt>Events</dt>
              <dd>
                {state.processedEventIds.length}/{state.events.length}
              </dd>
            </dl>
          </section>
          <section className="panel-block">
            <div className="section-title">
              <BarChart3 size={16} />
              Metrics
            </div>
            <MetricsPanel />
          </section>
          <section className="panel-block">
            <div className="section-title">Metric Trends</div>
            <MetricTrends />
          </section>
          <section className="panel-block algorithm-card">
            <div className="section-title">Algorithm Interface</div>
            <strong>{algorithm.name}</strong>
            <p>{algorithm.description}</p>
            <code>DecisionAlgorithm.decideAssignments(context)</code>
          </section>
        </aside>
      </main>
    </div>
  );
}

function AgentStepper({
  label,
  kind,
  value,
  setAgentCount
}: {
  label: string;
  kind: keyof AgentCounts;
  value: number;
  setAgentCount: (kind: keyof AgentCounts, value: number) => void;
}) {
  return (
    <div className="stepper-row">
      <span>{label}</span>
      <div>
        <button type="button" onClick={() => setAgentCount(kind, value - 1)} title={`Decrease ${label}`}>
          -
        </button>
        <strong>{value}</strong>
        <button type="button" onClick={() => setAgentCount(kind, value + 1)} title={`Increase ${label}`}>
          +
        </button>
      </div>
    </div>
  );
}
