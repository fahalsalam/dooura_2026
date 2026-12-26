import { toast } from "sonner";

/**
 * Thin helpers over the one app-wide Sonner toast (`<Toaster />` from
 * `@/components/ui/sonner`). Look, icons and colours all come from that host,
 * so nothing here sets its own styling. New code can call `toast` from
 * "sonner" directly.
 */

export type ToastType = "success" | "error" | "warning" | "info" | "loading";

export interface ToastConfig {
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  duration?: number;
  dismissible?: boolean;
}

function options(config: ToastConfig) {
  return {
    description: config.description,
    action: config.action,
    duration: config.duration,
    dismissible: config.dismissible,
  };
}

export class ToastService {
  static success(config: ToastConfig) {
    return toast.success(config.title, options(config));
  }

  static error(config: ToastConfig) {
    return toast.error(config.title, options(config));
  }

  static warning(config: ToastConfig) {
    return toast.warning(config.title, options(config));
  }

  static info(config: ToastConfig) {
    return toast.info(config.title, options(config));
  }

  /** Stays until dismissed with the returned id. */
  static loading(config: ToastConfig) {
    return toast.loading(config.title, options(config));
  }

  static promise<T>(
    promise: Promise<T>,
    config: {
      loading: string;
      success: string | ((data: T) => string);
      error: string | ((error: unknown) => string);
    }
  ) {
    return toast.promise(promise, config);
  }

  static dismiss(toastId: string | number) {
    toast.dismiss(toastId);
  }

  static dismissAll() {
    toast.dismiss();
  }

  static custom(config: ToastConfig & { type?: ToastType }) {
    const show = config.type ? toast[config.type] : toast;
    return show(config.title, options(config));
  }
}

/** Ready-made messages for common moments. */
export const showToast = {
  taskCreated: (taskTitle: string) =>
    ToastService.success({ title: "Task created", description: taskTitle }),

  taskUpdated: (taskTitle: string) =>
    ToastService.success({ title: "Task updated", description: taskTitle }),

  taskDeleted: (taskTitle: string) =>
    ToastService.success({ title: "Task deleted", description: taskTitle }),

  loginSuccess: (userName: string) =>
    ToastService.success({ title: "Welcome back", description: `Signed in as ${userName}.` }),

  loginError: (message: string) =>
    ToastService.error({ title: "Could not sign in", description: message }),

  logoutSuccess: () => ToastService.info({ title: "Signed out" }),

  apiError: (message: string, action?: { label: string; onClick: () => void }) =>
    ToastService.error({ title: "Something went wrong", description: message, action }),

  networkError: () =>
    ToastService.error({
      title: "Cannot reach the server",
      description: "Check your internet connection and try again.",
      action: { label: "Retry", onClick: () => window.location.reload() },
    }),

  validationError: (message: string) =>
    ToastService.warning({ title: "Check the form", description: message }),

  loading: (message: string) => ToastService.loading({ title: message }),
};

export { toast };
