# HeteroRescue-Sim

Browser-based heterogeneous unmanned rescue simulation for algorithm research and paper-quality visualization.

## Quick Start

```bash
npm install
npm run dev
```

Then open the local URL printed by Vite.

## Build

```bash
npm run build
```

The static output is written to `dist/` and can be deployed on Cloudflare Pages.

## Current Features

- Reproducible urban earthquake rescue scenario with fixed random seed.
- Multiple preset scenarios with configurable UAV/UGV/quadruped fleet sizes.
- UAV, UGV, and quadruped robot agents.
- Search-confirm task chain with true/false detections.
- Dynamic disaster events: smoke, aftershock, road blockage, survivor signal.
- 3D disaster scene and 2D probability/risk/communication maps.
- Greedy, nearest-feasible, risk-aware, and external-policy placeholder interfaces.
- Experiment metric dashboard, metric trend curves, and JSON export.

## Scenario Documentation

See [docs/SCENARIOS.md](docs/SCENARIOS.md) for preset definitions, research goals, and recommended evaluation metrics.
