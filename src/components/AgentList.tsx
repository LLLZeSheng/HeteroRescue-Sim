import { Battery, Bot, Car, RadioTower, Route } from "lucide-react";
import { useSimStore } from "../app/store";
import type { AgentKind } from "../sim/types";

const iconByKind = {
  uav: RadioTower,
  ugv: Car,
  quadruped: Bot
} satisfies Record<AgentKind, typeof Bot>;

export function AgentList() {
  const agents = useSimStore((store) => store.state.agents);
  const selectedAgentId = useSimStore((store) => store.selectedAgentId);
  const selectAgent = useSimStore((store) => store.selectAgent);

  return (
    <section className="panel-block">
      <div className="section-title">Agents</div>
      <div className="agent-list">
        {agents.map((agent) => {
          const Icon = iconByKind[agent.kind];
          const energyPercent = Math.max(0, Math.round((agent.energy / agent.maxEnergy) * 100));
          return (
            <button
              type="button"
              className={`agent-item ${selectedAgentId === agent.id ? "selected" : ""}`}
              key={agent.id}
              onClick={() => selectAgent(selectedAgentId === agent.id ? undefined : agent.id)}
            >
              <Icon size={18} />
              <div className="agent-main">
                <strong>{agent.label}</strong>
                <span>{agent.status}</span>
              </div>
              <div className="agent-stat" title="Energy">
                <Battery size={14} />
                <span>{energyPercent}%</span>
              </div>
              <div className="agent-stat" title="Distance">
                <Route size={14} />
                <span>{agent.distanceTravelled.toFixed(0)}</span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
