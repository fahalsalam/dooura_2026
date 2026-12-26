import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { RootState } from "@/store";

export type TaskTimerSnapshot = {
  taskId: string;
  liveElapsedMs: number;
  liveElapsedMinutes: number;
  timerRunning: boolean;
  timerPaused: boolean;
  updatedAt: number;
};

type TaskDetailsTimerState = {
  byTaskId: Record<string, TaskTimerSnapshot>;
};

const initialState: TaskDetailsTimerState = {
  byTaskId: {},
};

const taskDetailsTimerSlice = createSlice({
  name: "taskDetailsTimer",
  initialState,
  reducers: {
    upsertTaskTimerSnapshot: (state, action: PayloadAction<TaskTimerSnapshot>) => {
      state.byTaskId[action.payload.taskId] = action.payload;
    },
    clearTaskTimerSnapshot: (state, action: PayloadAction<string>) => {
      delete state.byTaskId[action.payload];
    },
  },
});

export const { upsertTaskTimerSnapshot, clearTaskTimerSnapshot } =
  taskDetailsTimerSlice.actions;

export const taskDetailsTimerReducer = taskDetailsTimerSlice.reducer;

export const selectTaskTimerSnapshot =
  (taskId: string) => (state: RootState): TaskTimerSnapshot | null =>
    state.taskDetailsTimer.byTaskId[taskId] ?? null;
