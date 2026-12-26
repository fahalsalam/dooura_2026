import { useState } from "react";
import { Camera, Video, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import type { ScreenshotConfig, ScreenRecordingConfig } from "@/types";
import { PageHeader } from "@/components/PageHeader";

export default function Settings() {
  const [currentScreenshotConfig, setCurrentScreenshotConfig] = useState<
    Partial<ScreenshotConfig>
  >({
    enabled: false,
    intervalMinutes: 2,
  });

  const [currentRecordingConfig, setCurrentRecordingConfig] = useState<
    Partial<ScreenRecordingConfig>
  >({
    enabled: false,
    intervalMinutes: 10,
  });

  const [screenshotConfig, setScreenshotConfig] = useState<
    Partial<ScreenshotConfig>
  >({});
  const [recordingConfig, setRecordingConfig] = useState<
    Partial<ScreenRecordingConfig>
  >({});
  const [isLoading, setIsLoading] = useState(false);

  const handleScreenshotConfigChange = (
    key: keyof ScreenshotConfig,
    value: any
  ) => {
    setScreenshotConfig((prev) => ({ ...prev, [key]: value }));
  };

  const handleRecordingConfigChange = (
    key: keyof ScreenRecordingConfig,
    value: any
  ) => {
    setRecordingConfig((prev) => ({ ...prev, [key]: value }));
  };

  const handleSaveScreenshotConfig = async () => {
    setIsLoading(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 500));
      setCurrentScreenshotConfig((prev) => ({ ...prev, ...screenshotConfig }));
      toast.success("Screenshot settings saved successfully");
      setScreenshotConfig({});
    } catch (error) {
      toast.error("Failed to save screenshot settings");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveRecordingConfig = async () => {
    setIsLoading(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 500));
      setCurrentRecordingConfig((prev) => ({ ...prev, ...recordingConfig }));
      toast.success("Screen recording settings saved successfully");
      setRecordingConfig({});
    } catch (error) {
      toast.error("Failed to save recording settings");
    } finally {
      setIsLoading(false);
    }
  };

  const isScreenshotEnabled =
    screenshotConfig?.enabled ?? currentScreenshotConfig?.enabled;
  const isRecordingEnabled =
    recordingConfig?.enabled ?? currentRecordingConfig?.enabled;

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background text-foreground">
      <PageHeader
        title="Settings"
        description="Configure your monitoring preferences"
      />

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 pb-6">
        <div className="max-w-2xl space-y-8">
          {/* Screenshot Monitoring */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Camera className="h-4 w-4 text-foreground" />
              <h2 className="text-xs font-semibold text-foreground">
                Screenshot Monitoring
              </h2>
            </div>

            <div className="space-y-4 pl-6">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-foreground">
                  Enable Screenshots
                </label>
                <button
                  type="button"
                  onClick={() =>
                    handleScreenshotConfigChange(
                      "enabled",
                      !isScreenshotEnabled
                    )
                  }
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    isScreenshotEnabled ? "bg-indigo-600" : "bg-muted-foreground/30"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-card transition-transform ${
                      isScreenshotEnabled ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>

              {isScreenshotEnabled && (
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-foreground">
                    Capture Interval (minutes)
                  </label>
                  <select
                    className="w-full px-3 py-2 text-xs border border-input rounded-md bg-background focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    value={
                      screenshotConfig?.intervalMinutes ??
                      currentScreenshotConfig?.intervalMinutes ??
                      2
                    }
                    onChange={(e) =>
                      handleScreenshotConfigChange(
                        "intervalMinutes",
                        Number(e.target.value)
                      )
                    }
                  >
                    <option value={0.5}>30 seconds</option>
                    <option value={1}>1 minute</option>
                    <option value={2}>2 minutes</option>
                    <option value={5}>5 minutes</option>
                    <option value={10}>10 minutes</option>
                  </select>
                </div>
              )}

              <Button
                onClick={handleSaveScreenshotConfig}
                disabled={isLoading}
                className="h-8 text-xs bg-indigo-600 text-white hover:bg-indigo-700"
              >
                <Save className="mr-2 h-3.5 w-3.5" />
                Save Screenshot Settings
              </Button>
            </div>
          </div>

          {/* Divider */}
          <div className="border-t border-border" />

          {/* Screen Recording */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Video className="h-4 w-4 text-foreground" />
              <h2 className="text-xs font-semibold text-foreground">
                Screen Recording
              </h2>
            </div>

            <div className="space-y-4 pl-6">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-foreground">
                  Enable Screen Recording
                </label>
                <button
                  type="button"
                  onClick={() =>
                    handleRecordingConfigChange("enabled", !isRecordingEnabled)
                  }
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    isRecordingEnabled ? "bg-indigo-600" : "bg-muted-foreground/30"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-card transition-transform ${
                      isRecordingEnabled ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>

              {isRecordingEnabled && (
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-foreground">
                    Recording Interval (minutes)
                  </label>
                  <select
                    className="w-full px-3 py-2 text-xs border border-input rounded-md bg-background focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    value={
                      recordingConfig?.intervalMinutes ??
                      currentRecordingConfig?.intervalMinutes ??
                      10
                    }
                    onChange={(e) =>
                      handleRecordingConfigChange(
                        "intervalMinutes",
                        Number(e.target.value)
                      )
                    }
                  >
                    <option value={5}>5 minutes</option>
                    <option value={10}>10 minutes</option>
                    <option value={15}>15 minutes</option>
                    <option value={30}>30 minutes</option>
                    <option value={60}>1 hour</option>
                    <option value={120}>2 hours</option>
                  </select>
                </div>
              )}

              <Button
                onClick={handleSaveRecordingConfig}
                disabled={isLoading}
                className="h-8 text-xs bg-indigo-600 text-white hover:bg-indigo-700"
              >
                <Save className="mr-2 h-3.5 w-3.5" />
                Save Recording Settings
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
