import { useEffect, useRef } from "react";
import { useSimStore, type ViewMode } from "../app/store";
import type { Agent, CellState, RescueTask } from "../sim/types";

export function Map2D({ mode }: { mode: Exclude<ViewMode, "3d"> }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const state = useSimStore((store) => store.state);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const parent = canvas.parentElement!;
    const rect = parent.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(dpr, dpr);
    drawMap(ctx, rect.width, rect.height, mode, state.cells, state.agents, state.tasks, state.config.width, state.config.height);
  }, [mode, state]);

  return <canvas ref={canvasRef} className="map2d" />;
}

function drawMap(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  mode: Exclude<ViewMode, "3d">,
  cells: CellState[],
  agents: Agent[],
  tasks: RescueTask[],
  gridW: number,
  gridH: number
) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#111716";
  ctx.fillRect(0, 0, width, height);
  const size = Math.min(width / gridW, height / gridH);
  const ox = (width - gridW * size) / 2;
  const oy = (height - gridH * size) / 2;

  for (const cell of cells) {
    ctx.fillStyle = colorFor(cell, mode);
    ctx.fillRect(ox + cell.x * size, oy + cell.y * size, Math.ceil(size), Math.ceil(size));
  }

  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= gridW; x += 5) {
    ctx.beginPath();
    ctx.moveTo(ox + x * size, oy);
    ctx.lineTo(ox + x * size, oy + gridH * size);
    ctx.stroke();
  }
  for (let y = 0; y <= gridH; y += 5) {
    ctx.beginPath();
    ctx.moveTo(ox, oy + y * size);
    ctx.lineTo(ox + gridW * size, oy + y * size);
    ctx.stroke();
  }

  for (const task of tasks) {
    ctx.beginPath();
    ctx.fillStyle = task.status === "completed" ? "#50d890" : task.status === "failed" ? "#d75a4a" : "#ffd166";
    ctx.arc(ox + task.position.x * size, oy + task.position.y * size, Math.max(3, size * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }

  for (const agent of agents) {
    drawPath(ctx, agent, ox, oy, size);
    ctx.beginPath();
    ctx.fillStyle = agent.kind === "uav" ? "#56c7ff" : agent.kind === "ugv" ? "#f0c94a" : "#7bea9c";
    const radius = agent.kind === "uav" ? 5 : 4;
    ctx.arc(ox + agent.position.x * size, oy + agent.position.y * size, radius, 0, Math.PI * 2);
    ctx.fill();
    if (mode === "communication") {
      ctx.beginPath();
      ctx.strokeStyle = "rgba(87, 211, 152, 0.24)";
      ctx.arc(ox + agent.position.x * size, oy + agent.position.y * size, agent.communicationRange * size, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawPath(ctx: CanvasRenderingContext2D, agent: Agent, ox: number, oy: number, size: number) {
  if (agent.path.length < 2) return;
  ctx.beginPath();
  ctx.strokeStyle = agent.kind === "uav" ? "rgba(86,199,255,0.55)" : agent.kind === "ugv" ? "rgba(240,201,74,0.56)" : "rgba(123,234,156,0.6)";
  ctx.lineWidth = agent.kind === "uav" ? 1.4 : 1.8;
  const recent = agent.path.slice(-90);
  ctx.moveTo(ox + recent[0].x * size, oy + recent[0].y * size);
  for (const point of recent.slice(1)) {
    ctx.lineTo(ox + point.x * size, oy + point.y * size);
  }
  ctx.stroke();
}

function colorFor(cell: CellState, mode: Exclude<ViewMode, "3d">) {
  if (mode === "probability") return heat(cell.targetPrior, [18, 34, 54], [57, 196, 230], [255, 224, 120]);
  if (mode === "risk") return heat(cell.risk, [20, 25, 28], [229, 111, 55], [255, 55, 55]);
  const quality = 1 - cell.communicationLoss;
  if (cell.type === "building") return `rgba(95,105,112,${0.35 + cell.communicationLoss * 0.55})`;
  return heat(quality, [77, 45, 48], [237, 196, 80], [72, 213, 148]);
}

function heat(value: number, low: number[], mid: number[], high: number[]) {
  const clamped = Math.max(0, Math.min(1, value));
  const from = clamped < 0.5 ? low : mid;
  const to = clamped < 0.5 ? mid : high;
  const t = clamped < 0.5 ? clamped * 2 : (clamped - 0.5) * 2;
  const rgb = from.map((channel, index) => Math.round(channel + (to[index] - channel) * t));
  return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
}
