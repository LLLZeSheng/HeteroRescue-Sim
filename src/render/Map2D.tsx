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
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
  const size = Math.min(width / gridW, height / gridH);
  const ox = (width - gridW * size) / 2;
  const oy = (height - gridH * size) / 2;

  drawBackground(ctx, width, height);
  drawBaseCells(ctx, cells, ox, oy, size);
  drawSemanticEdges(ctx, cells, ox, oy, size);
  drawOverlay(ctx, cells, mode, ox, oy, size);
  drawGrid(ctx, ox, oy, gridW, gridH, size);
  drawTasks(ctx, tasks, ox, oy, size);
  drawAgentRanges(ctx, agents, mode, ox, oy, size);
  drawAgentPaths(ctx, agents, ox, oy, size);
  drawAgents(ctx, agents, ox, oy, size);
  drawLegend(ctx, mode, width, height);
}

function drawBackground(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, "#0e1413");
  gradient.addColorStop(0.55, "#121b18");
  gradient.addColorStop(1, "#0a0f0f");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

function drawBaseCells(ctx: CanvasRenderingContext2D, cells: CellState[], ox: number, oy: number, size: number) {
  for (const cell of cells) {
    ctx.fillStyle = baseColor(cell);
    ctx.fillRect(ox + cell.x * size, oy + cell.y * size, Math.ceil(size), Math.ceil(size));
    if (cell.type === "building") {
      ctx.fillStyle = `rgba(21,24,24,${0.18 + cell.damageLevel * 0.22})`;
      ctx.fillRect(ox + cell.x * size + size * 0.08, oy + cell.y * size + size * 0.08, size * 0.84, size * 0.84);
    }
    if (cell.type === "rubble") {
      ctx.fillStyle = "rgba(230,214,190,0.22)";
      ctx.beginPath();
      ctx.arc(ox + (cell.x + 0.36) * size, oy + (cell.y + 0.42) * size, Math.max(1.2, size * 0.16), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(55,50,46,0.26)";
      ctx.fillRect(ox + (cell.x + 0.58) * size, oy + (cell.y + 0.2) * size, size * 0.24, size * 0.2);
    }
  }
}

function drawSemanticEdges(ctx: CanvasRenderingContext2D, cells: CellState[], ox: number, oy: number, size: number) {
  ctx.save();
  ctx.lineWidth = Math.max(1, size * 0.12);
  for (const cell of cells) {
    if (cell.type !== "road") continue;
    const cx = ox + (cell.x + 0.5) * size;
    const cy = oy + (cell.y + 0.5) * size;
    ctx.strokeStyle = "rgba(245,232,188,0.35)";
    if (cell.x % 6 === 0 || cell.y % 6 === 0) {
      ctx.beginPath();
      ctx.moveTo(cx - size * 0.2, cy);
      ctx.lineTo(cx + size * 0.2, cy);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawOverlay(
  ctx: CanvasRenderingContext2D,
  cells: CellState[],
  mode: Exclude<ViewMode, "3d">,
  ox: number,
  oy: number,
  size: number
) {
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  for (const cell of cells) {
    const value = mode === "probability" ? cell.targetPrior : mode === "risk" ? cell.risk : 1 - cell.communicationLoss;
    ctx.fillStyle = overlayColor(value, mode);
    ctx.fillRect(ox + cell.x * size, oy + cell.y * size, Math.ceil(size), Math.ceil(size));
  }
  ctx.restore();
}

function drawGrid(ctx: CanvasRenderingContext2D, ox: number, oy: number, gridW: number, gridH: number, size: number) {
  ctx.strokeStyle = "rgba(255,255,255,0.035)";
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
}

function drawTasks(ctx: CanvasRenderingContext2D, tasks: RescueTask[], ox: number, oy: number, size: number) {
  for (const task of tasks) {
    const x = ox + task.position.x * size;
    const y = oy + task.position.y * size;
    const color = task.status === "completed" ? "#50d890" : task.status === "failed" ? "#d75a4a" : "#ffd166";
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - Math.max(5, size * 0.9));
    ctx.lineTo(x + Math.max(5, size * 0.68), y);
    ctx.lineTo(x, y + Math.max(5, size * 0.9));
    ctx.lineTo(x - Math.max(5, size * 0.68), y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawAgentRanges(
  ctx: CanvasRenderingContext2D,
  agents: Agent[],
  mode: Exclude<ViewMode, "3d">,
  ox: number,
  oy: number,
  size: number
) {
  for (const agent of agents) {
    const x = ox + agent.position.x * size;
    const y = oy + agent.position.y * size;
    const range = (mode === "communication" ? agent.communicationRange : agent.sensingRange) * size;
    ctx.beginPath();
    ctx.strokeStyle = mode === "communication" ? "rgba(100,220,155,0.26)" : "rgba(95,190,255,0.18)";
    ctx.fillStyle = mode === "communication" ? "rgba(100,220,155,0.045)" : "rgba(95,190,255,0.035)";
    ctx.arc(x, y, range, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawAgentPaths(ctx: CanvasRenderingContext2D, agents: Agent[], ox: number, oy: number, size: number) {
  for (const agent of agents) {
    if (agent.path.length < 2) continue;
    const color = agent.kind === "uav" ? "#56c7ff" : agent.kind === "ugv" ? "#f0c94a" : "#7bea9c";
    const recent = agent.path.slice(-140);
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = color;
    ctx.globalAlpha = agent.kind === "uav" ? 0.52 : 0.68;
    ctx.lineWidth = agent.kind === "uav" ? Math.max(1.4, size * 0.18) : Math.max(2.2, size * 0.24);
    ctx.beginPath();
    ctx.moveTo(ox + recent[0].x * size, oy + recent[0].y * size);
    for (const point of recent.slice(1)) {
      ctx.lineTo(ox + point.x * size, oy + point.y * size);
    }
    ctx.stroke();
    ctx.globalAlpha = 0.95;
    for (let i = 8; i < recent.length; i += 16) {
      ctx.beginPath();
      ctx.fillStyle = color;
      ctx.arc(ox + recent[i].x * size, oy + recent[i].y * size, Math.max(1.6, size * 0.16), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawAgents(ctx: CanvasRenderingContext2D, agents: Agent[], ox: number, oy: number, size: number) {
  for (const agent of agents) {
    const x = ox + agent.position.x * size;
    const y = oy + agent.position.y * size;
    const color = agent.kind === "uav" ? "#56c7ff" : agent.kind === "ugv" ? "#f0c94a" : "#7bea9c";
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = color;
    if (agent.kind === "uav") {
      ctx.beginPath();
      ctx.moveTo(x, y - 7);
      ctx.lineTo(x + 8, y + 6);
      ctx.lineTo(x, y + 3);
      ctx.lineTo(x - 8, y + 6);
      ctx.closePath();
      ctx.fill();
    } else if (agent.kind === "ugv") {
      roundedRect(ctx, x - 6, y - 4, 12, 8, 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(x, y, 5.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(245,255,245,0.72)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawLegend(ctx: CanvasRenderingContext2D, mode: Exclude<ViewMode, "3d">, width: number, height: number) {
  const labels = mode === "probability" ? ["low prior", "high prior"] : mode === "risk" ? ["low risk", "high risk"] : ["weak link", "stable link"];
  const x = width - 176;
  const y = height - 42;
  const gradient = ctx.createLinearGradient(x, y, x + 120, y);
  gradient.addColorStop(0, mode === "risk" ? "#171b1d" : mode === "communication" ? "#7d3d42" : "#10243a");
  gradient.addColorStop(0.5, mode === "risk" ? "#c47738" : mode === "communication" ? "#e4c553" : "#3cc4de");
  gradient.addColorStop(1, mode === "risk" ? "#ff4545" : mode === "communication" ? "#52d493" : "#ffe07a");
  ctx.fillStyle = "rgba(9,13,12,0.72)";
  roundedRect(ctx, x - 10, y - 18, 166, 44, 7);
  ctx.fill();
  ctx.fillStyle = gradient;
  roundedRect(ctx, x, y, 120, 9, 4);
  ctx.fill();
  ctx.fillStyle = "#aebbb4";
  ctx.font = "11px Inter, sans-serif";
  ctx.fillText(labels[0], x, y + 23);
  ctx.fillText(labels[1], x + 72, y + 23);
}

function baseColor(cell: CellState) {
  if (cell.type === "road") return "#35393a";
  if (cell.type === "building") return cell.damageLevel > 0.6 ? "#7d7770" : "#9fa39a";
  if (cell.type === "rubble") return "#786e62";
  if (cell.type === "fire") return "#6f3427";
  if (cell.type === "water") return "#2f6b7f";
  if (cell.type === "safe_zone") return "#2a6e5d";
  const shade = Math.round(60 + cell.elevation * 38 - cell.traversability * 12);
  return `rgb(${shade},${Math.round(shade + 9)},${Math.round(shade + 2)})`;
}

function overlayColor(value: number, mode: Exclude<ViewMode, "3d">) {
  const alpha = mode === "communication" ? 0.34 : 0.42;
  const color =
    mode === "probability"
      ? heat(value, [18, 34, 54], [57, 196, 230], [255, 224, 120])
      : mode === "risk"
        ? heat(value, [20, 25, 28], [229, 111, 55], [255, 55, 55])
        : heat(value, [122, 56, 62], [230, 197, 80], [72, 213, 148]);
  return color.replace("rgb", "rgba").replace(")", `,${alpha})`);
}

function heat(value: number, low: number[], mid: number[], high: number[]) {
  const clamped = Math.max(0, Math.min(1, value));
  const from = clamped < 0.5 ? low : mid;
  const to = clamped < 0.5 ? mid : high;
  const t = clamped < 0.5 ? clamped * 2 : (clamped - 0.5) * 2;
  const rgb = from.map((channel, index) => Math.round(channel + (to[index] - channel) * t));
  return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}
