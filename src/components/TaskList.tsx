import { CheckCircle2, Clock, MapPin, TriangleAlert, XCircle } from "lucide-react";
import { useSimStore } from "../app/store";
import type { TaskStatus } from "../sim/types";

const statusIcon = {
  pending: Clock,
  assigned: MapPin,
  in_progress: MapPin,
  completed: CheckCircle2,
  expired: TriangleAlert,
  failed: XCircle
} satisfies Record<TaskStatus, typeof Clock>;

export function TaskList() {
  const tasks = useSimStore((store) => store.state.tasks);
  const selectedTaskId = useSimStore((store) => store.selectedTaskId);
  const selectTask = useSimStore((store) => store.selectTask);

  const visible = [...tasks]
    .sort((a, b) => priorityScore(b) - priorityScore(a))
    .slice(0, 12);

  return (
    <section className="panel-block task-panel">
      <div className="section-title">任务队列</div>
      <div className="task-list">
        {visible.length === 0 ? (
          <div className="empty-note">等待 UAV 发现疑似目标</div>
        ) : (
          visible.map((task) => {
            const Icon = statusIcon[task.status];
            return (
              <button
                type="button"
                className={`task-item ${selectedTaskId === task.id ? "selected" : ""}`}
                key={task.id}
                onClick={() => selectTask(selectedTaskId === task.id ? undefined : task.id)}
              >
                <Icon size={16} />
                <div>
                  <strong>{task.id}</strong>
                  <span>
                    {task.status} · C {Math.round(task.confidence * 100)} · R {Math.round(task.risk * 100)}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}

function priorityScore(task: { status: TaskStatus; priority: number; confidence: number; deadlineStep: number }) {
  const statusBoost = task.status === "pending" || task.status === "assigned" || task.status === "in_progress" ? 2 : 0;
  return statusBoost + task.priority + task.confidence - task.deadlineStep / 1000;
}
