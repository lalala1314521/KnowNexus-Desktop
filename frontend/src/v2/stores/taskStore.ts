import { create } from "zustand";

export type BackgroundTaskStatus = "parsing" | "generating" | "done" | "saved" | "error" | "cancelled";

export type TaskTraceItem = {
  text?: string;
  type?: string;
  detail?: string;
  ms?: number;
};

export type BackgroundTask = {
  id: string;
  title: string;
  status: BackgroundTaskStatus;
  stage?: string;
  progress?: number;
  jobId?: string;
  sourceId?: string;
  versionId?: string;
  graphId?: string;
  error?: string;
  retryable?: boolean;
  resumable?: boolean;
  cancellationBlocked?: boolean;
  attempt?: number;
  totalTokens?: number | null;
  elapsedMs?: number | null;
  trace?: TaskTraceItem[];
  createdAt: number;
};

type TaskState = {
  tasks: BackgroundTask[];
  activeTaskId: string | null;
  displayMode: "expanded" | "pill";
  addTask: (task: Omit<BackgroundTask, "createdAt">) => void;
  updateTask: (id: string, patch: Partial<BackgroundTask>) => void;
  removeTask: (id: string) => void;
  clearFinished: () => void;
  setActiveTask: (id: string | null) => void;
  setDisplayMode: (mode: "expanded" | "pill") => void;
  focusTask: (id: string) => void;
};

export const useTaskStore = create<TaskState>((set) => ({
  tasks: [],
  activeTaskId: null,
  displayMode: "pill",

  addTask: (task) =>
    set((s) => ({
      activeTaskId: task.id,
      displayMode: s.displayMode === "expanded" ? "expanded" : "pill",
      tasks: [{ ...task, createdAt: Date.now() }, ...s.tasks.filter((t) => t.id !== task.id)].slice(0, 20),
    })),

  updateTask: (id, patch) =>
    set((s) => ({
      tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    })),

  removeTask: (id) =>
    set((s) => {
      const remaining = s.tasks.filter((t) => t.id !== id);
      return {
        tasks: remaining,
        activeTaskId: s.activeTaskId === id ? (remaining[0]?.id ?? null) : s.activeTaskId,
      };
    }),

  clearFinished: () =>
    set((s) => {
      const remaining = s.tasks.filter((t) => t.status === "parsing" || t.status === "generating");
      return {
        tasks: remaining,
        activeTaskId: remaining.some((t) => t.id === s.activeTaskId) ? s.activeTaskId : (remaining[0]?.id ?? null),
      };
    }),

  setActiveTask: (id) => set({ activeTaskId: id }),

  setDisplayMode: (mode) => set({ displayMode: mode }),

  focusTask: (id) => set({ activeTaskId: id, displayMode: "expanded" }),
}));
