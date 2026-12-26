import { configureStore } from "@reduxjs/toolkit";
import { authReducer } from "@/store/authSlice";
import { taskDetailsTimerReducer } from "@/store/taskDetailsTimerSlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    taskDetailsTimer: taskDetailsTimerReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
