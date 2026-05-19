import { Canvas } from "@react-three/fiber";
import { ContactShadows, OrbitControls, Sky } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";
import { useSimStore } from "../app/store";
import type { Agent, CellState, RescueTask } from "../sim/types";

const scale = 0.42;

export function Scene3D() {
  const state = useSimStore((store) => store.state);
  const selectedAgentId = useSimStore((store) => store.selectedAgentId);
  const selectedTaskId = useSimStore((store) => store.selectedTaskId);

  const materials = useSceneMaterials();
  const importantCells = useMemo(
    () => state.cells.filter((cell) => cell.type !== "open" || cell.risk > 0.45 || cell.targetPrior > 0.48),
    [state.cells]
  );

  return (
    <Canvas camera={{ position: [0, 22, 30], fov: 48 }} dpr={[1, 1.7]} shadows>
      <ambientLight intensity={0.58} />
      <directionalLight position={[12, 26, 16]} intensity={1.25} castShadow shadow-mapSize={1536} />
      <Sky sunPosition={[8, 12, 6]} turbidity={8} rayleigh={0.6} />
      <group position={[-(state.config.width * scale) / 2, 0, -(state.config.height * scale) / 2]}>
        <Ground width={state.config.width} height={state.config.height} />
        <DetailLayer cells={state.cells} />
        {importantCells.map((cell) => (
          <CellMesh key={`${cell.x}-${cell.y}`} cell={cell} materials={materials} />
        ))}
        {state.events.map((event) => (
          <EventPlume key={event.id} event={event} processed={state.processedEventIds.includes(event.id)} />
        ))}
        {state.tasks.map((task) => (
          <TaskMarker key={task.id} task={task} selected={selectedTaskId === task.id} />
        ))}
        {state.agents.map((agent) => (
          <AgentMesh key={agent.id} agent={agent} selected={selectedAgentId === agent.id} />
        ))}
      </group>
      <ContactShadows opacity={0.28} scale={36} blur={2.4} far={18} />
      <OrbitControls makeDefault enableDamping dampingFactor={0.08} minDistance={8} maxDistance={54} />
    </Canvas>
  );
}

function Ground({ width, height }: { width: number; height: number }) {
  const texture = useMemo(() => makeGroundTexture(), []);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(width * scale) / 2, -0.02, (height * scale) / 2]} receiveShadow>
      <planeGeometry args={[width * scale, height * scale, 1, 1]} />
      <meshStandardMaterial map={texture} roughness={0.96} color="#7c8076" />
    </mesh>
  );
}

function CellMesh({
  cell,
  materials
}: {
  cell: CellState;
  materials: ReturnType<typeof useSceneMaterials>;
}) {
  const x = cell.x * scale;
  const z = cell.y * scale;
  if (cell.type === "road") {
    return (
      <mesh position={[x, 0.012, z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[scale * 1.04, scale * 1.04]} />
        <meshStandardMaterial map={materials.road} roughness={0.85} />
      </mesh>
    );
  }
  if (cell.type === "building") {
    const height = Math.max(0.35, cell.buildingHeight * 0.34);
    return (
      <group>
        <mesh position={[x, height / 2, z]} castShadow receiveShadow>
          <boxGeometry args={[scale * 0.94, height, scale * 0.94]} />
          <meshStandardMaterial
            map={materials.facade}
            color={cell.damageLevel > 0.55 ? "#9b9187" : "#b6b4a9"}
            roughness={0.82}
          />
        </mesh>
        <mesh position={[x, height + 0.012, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[scale * 0.9, scale * 0.9]} />
          <meshStandardMaterial color={cell.damageLevel > 0.58 ? "#5e5751" : "#777b76"} roughness={0.9} />
        </mesh>
        {cell.damageLevel > 0.52 && (
          <mesh position={[x + scale * 0.18, height + 0.04, z - scale * 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[scale * (0.12 + cell.damageLevel * 0.1), 14]} />
            <meshBasicMaterial color="#2b2927" transparent opacity={0.42} />
          </mesh>
        )}
      </group>
    );
  }
  if (cell.type === "rubble") {
    return <RubbleCell cell={cell} texture={materials.rubble} />;
  }
  if (cell.type === "fire") {
    return <FireCell cell={cell} />;
  }
  if (cell.type === "safe_zone") {
    return (
      <mesh position={[x, 0.018, z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[scale * 1.05, scale * 1.05]} />
        <meshBasicMaterial color="#2f8f74" transparent opacity={0.48} />
      </mesh>
    );
  }
  if (cell.type === "water") {
    return (
      <mesh position={[x, 0.01, z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[scale, scale]} />
        <meshStandardMaterial color="#346f8c" roughness={0.42} metalness={0.05} transparent opacity={0.72} />
      </mesh>
    );
  }
  if (cell.risk > 0.5 || cell.targetPrior > 0.55) {
    const color = cell.risk > 0.5 ? "#e65b35" : "#55c7ff";
    return (
      <mesh position={[x, 0.026, z]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[scale * 0.48, 18]} />
        <meshBasicMaterial color={color} transparent opacity={cell.risk > 0.5 ? 0.18 : 0.13} />
      </mesh>
    );
  }
  return null;
}

function RubbleCell({ cell, texture }: { cell: CellState; texture: THREE.Texture }) {
  const chunks = useMemo(() => [0, 1, 2].map((i) => ({ i, h: 0.08 + cell.damageLevel * (0.08 + i * 0.03) })), [cell.damageLevel]);
  return (
    <group position={[cell.x * scale, 0, cell.y * scale]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 0]} receiveShadow>
        <planeGeometry args={[scale * 1.05, scale * 1.05]} />
        <meshStandardMaterial map={texture} color="#897b6e" roughness={0.96} />
      </mesh>
      {chunks.map(({ i, h }) => (
        <mesh key={i} position={[(i - 1) * scale * 0.18, h / 2, (i % 2) * scale * 0.12]} castShadow>
          <boxGeometry args={[scale * 0.28, h, scale * 0.22]} />
          <meshStandardMaterial color={i === 1 ? "#5e5b55" : "#7f786e"} roughness={0.98} />
        </mesh>
      ))}
    </group>
  );
}

function FireCell({ cell }: { cell: CellState }) {
  return (
    <group position={[cell.x * scale, 0, cell.y * scale]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <planeGeometry args={[scale, scale]} />
        <meshBasicMaterial color="#e44c22" transparent opacity={0.42} />
      </mesh>
      <mesh position={[0, 0.28, 0]}>
        <coneGeometry args={[scale * 0.22, 0.62, 9]} />
        <meshBasicMaterial color="#ffb342" transparent opacity={0.68} />
      </mesh>
      <mesh position={[0.03, 0.52, -0.02]}>
        <sphereGeometry args={[scale * 0.32, 12, 8]} />
        <meshBasicMaterial color="#6d6b67" transparent opacity={0.25} />
      </mesh>
    </group>
  );
}

function DetailLayer({ cells }: { cells: CellState[] }) {
  const roadDetails = useMemo(
    () => cells.filter((cell) => cell.type === "road" && cell.x % 8 === 0 && cell.y % 8 === 0).slice(0, 80),
    [cells]
  );
  const barriers = useMemo(
    () => cells.filter((cell) => cell.type === "rubble" && (cell.x + cell.y) % 13 === 0).slice(0, 70),
    [cells]
  );
  return (
    <group>
      {roadDetails.map((cell) => (
        <StreetLight key={`light-${cell.x}-${cell.y}`} x={cell.x * scale} z={cell.y * scale} />
      ))}
      {barriers.map((cell) => (
        <Barrier key={`barrier-${cell.x}-${cell.y}`} x={cell.x * scale} z={cell.y * scale} />
      ))}
    </group>
  );
}

function StreetLight({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x + scale * 0.42, 0, z + scale * 0.42]}>
      <mesh position={[0, 0.38, 0]} castShadow>
        <cylinderGeometry args={[0.012, 0.016, 0.76, 8]} />
        <meshStandardMaterial color="#2f3333" metalness={0.35} roughness={0.45} />
      </mesh>
      <mesh position={[0.08, 0.75, 0]}>
        <boxGeometry args={[0.18, 0.025, 0.045]} />
        <meshBasicMaterial color="#ffe8a8" transparent opacity={0.72} />
      </mesh>
    </group>
  );
}

function Barrier({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0.08, z]} rotation={[0, Math.PI * 0.16, 0]}>
      <mesh castShadow>
        <boxGeometry args={[scale * 0.72, 0.08, 0.08]} />
        <meshStandardMaterial color="#d86a3a" roughness={0.75} />
      </mesh>
      <mesh position={[0, 0.004, 0.045]}>
        <boxGeometry args={[scale * 0.62, 0.025, 0.015]} />
        <meshBasicMaterial color="#f7f0d5" />
      </mesh>
    </group>
  );
}

function EventPlume({
  event,
  processed
}: {
  event: { type: string; position: { x: number; y: number }; radius: number; magnitude: number };
  processed: boolean;
}) {
  if (!processed && event.type !== "fire_growth") return null;
  const color = event.type === "survivor_signal" ? "#62dca0" : event.type === "road_blockage" ? "#9b8874" : "#6f6d68";
  const opacity = processed ? 0.16 + event.magnitude * 0.32 : 0.08;
  return (
    <group position={[event.position.x * scale, 0.08, event.position.y * scale]}>
      <mesh position={[0, 0.48, 0]}>
        <sphereGeometry args={[event.radius * scale * 0.22, 18, 10]} />
        <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[event.radius * scale * 0.44, event.radius * scale * 0.48, 40]} />
        <meshBasicMaterial color={color} transparent opacity={0.22} />
      </mesh>
    </group>
  );
}

function AgentMesh({ agent, selected }: { agent: Agent; selected: boolean }) {
  const position: [number, number, number] = [agent.position.x * scale, agent.kind === "uav" ? 3.6 : 0.28, agent.position.y * scale];
  const color = agent.kind === "uav" ? "#55b7ff" : agent.kind === "ugv" ? "#f3c950" : "#76df9a";

  return (
    <group position={position}>
      {agent.kind === "uav" ? (
        <group>
          <mesh castShadow>
            <boxGeometry args={[0.42, 0.08, 0.18]} />
            <meshStandardMaterial color={color} metalness={0.2} roughness={0.42} />
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <boxGeometry args={[0.42, 0.025, 0.025]} />
            <meshStandardMaterial color="#d9edf8" />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[0.18, 0.01, 8, 16]} />
            <meshBasicMaterial color="#d9edf8" />
          </mesh>
        </group>
      ) : agent.kind === "ugv" ? (
        <group>
          <mesh castShadow>
            <boxGeometry args={[0.42, 0.22, 0.28]} />
            <meshStandardMaterial color={color} roughness={0.52} />
          </mesh>
          <Wheel x={-0.18} z={-0.16} />
          <Wheel x={0.18} z={-0.16} />
          <Wheel x={-0.18} z={0.16} />
          <Wheel x={0.18} z={0.16} />
        </group>
      ) : (
        <group>
          <mesh castShadow>
            <boxGeometry args={[0.36, 0.16, 0.22]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
          {[-1, 1].map((sx) =>
            [-1, 1].map((sz) => (
              <mesh key={`${sx}-${sz}`} position={[sx * 0.18, -0.14, sz * 0.13]} castShadow>
                <capsuleGeometry args={[0.025, 0.24, 4, 8]} />
                <meshStandardMaterial color="#d9f7df" roughness={0.65} />
              </mesh>
            ))
          )}
        </group>
      )}
      <mesh position={[0, selected ? 0.7 : 0.52, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.22, 0.28, 30]} />
        <meshBasicMaterial color={selected ? "#ffffff" : color} transparent opacity={selected ? 0.95 : 0.5} />
      </mesh>
      {agent.path.length > 2 && <PathLine path={agent.path} color={color} aerial={agent.kind === "uav"} />}
    </group>
  );
}

function Wheel({ x, z }: { x: number; z: number }) {
  return (
    <mesh position={[x, -0.06, z]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.07, 0.07, 0.045, 16]} />
      <meshStandardMaterial color="#202225" roughness={0.7} />
    </mesh>
  );
}

function TaskMarker({ task, selected }: { task: RescueTask; selected: boolean }) {
  const color = task.status === "completed" ? "#48d597" : task.status === "failed" ? "#d35b54" : "#ffda61";
  return (
    <group position={[task.position.x * scale, 0.46, task.position.y * scale]}>
      <mesh>
        <octahedronGeometry args={[selected ? 0.26 : 0.18, 0]} />
        <meshBasicMaterial color={color} transparent opacity={selected ? 1 : 0.78} />
      </mesh>
      <mesh position={[0, -0.42, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.18, 0.22, 24]} />
        <meshBasicMaterial color={color} transparent opacity={0.52} />
      </mesh>
    </group>
  );
}

function PathLine({ path, color, aerial }: { path: Agent["path"]; color: string; aerial: boolean }) {
  const points = useMemo(
    () => path.slice(-90).map((point) => new THREE.Vector3((point.x - path[path.length - 1].x) * scale, aerial ? -0.01 : 0.06, (point.y - path[path.length - 1].y) * scale)),
    [path, aerial]
  );
  const geometry = useMemo(() => new THREE.BufferGeometry().setFromPoints(points), [points]);
  const line = useMemo(() => {
    const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.62 });
    return new THREE.Line(geometry, material);
  }, [geometry, color]);
  return <primitive object={line} />;
}

function useSceneMaterials() {
  return useMemo(
    () => ({
      ground: makeGroundTexture(),
      road: makeRoadTexture(),
      rubble: makeRubbleTexture(),
      facade: makeFacadeTexture()
    }),
    []
  );
}

function textureFromCanvas(draw: (ctx: CanvasRenderingContext2D, size: number) => void) {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  draw(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(18, 18);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeGroundTexture() {
  return textureFromCanvas((ctx, size) => {
    ctx.fillStyle = "#76796f";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 280; i += 1) {
      const shade = 90 + ((i * 37) % 55);
      ctx.fillStyle = `rgba(${shade},${shade + 4},${shade - 5},0.18)`;
      ctx.fillRect((i * 29) % size, (i * 47) % size, 1 + (i % 5), 1 + (i % 4));
    }
  });
}

function makeRoadTexture() {
  return textureFromCanvas((ctx, size) => {
    ctx.fillStyle = "#3b3d3e";
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = "rgba(230,226,196,0.46)";
    ctx.lineWidth = 5;
    ctx.setLineDash([18, 14]);
    ctx.beginPath();
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.stroke();
  });
}

function makeRubbleTexture() {
  return textureFromCanvas((ctx, size) => {
    ctx.fillStyle = "#70675e";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 90; i += 1) {
      ctx.fillStyle = i % 3 === 0 ? "#9b9185" : i % 3 === 1 ? "#5d5853" : "#b1a89a";
      ctx.beginPath();
      ctx.arc((i * 41) % size, (i * 23) % size, 2 + (i % 7), 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function makeFacadeTexture() {
  return textureFromCanvas((ctx, size) => {
    ctx.fillStyle = "#aaa79d";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "rgba(34,42,48,0.45)";
    for (let y = 12; y < size; y += 24) {
      for (let x = 10; x < size; x += 22) {
        ctx.fillRect(x, y, 9, 12);
      }
    }
    ctx.strokeStyle = "rgba(70,55,45,0.35)";
    ctx.beginPath();
    ctx.moveTo(8, 20);
    ctx.lineTo(45, 60);
    ctx.lineTo(25, 96);
    ctx.stroke();
  });
}
