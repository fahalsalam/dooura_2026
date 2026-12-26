import { useState } from "react";
import { useQuery } from "react-query";
import { Download, MonitorDown } from "lucide-react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { errorText } from "@/components/page/Page";
import { agentAdminApi, agentDownloadUrl } from "@/services/agentAdmin";

const megabytes = (bytes: number) => `${Math.round(bytes / (1024 * 1024))} MB`;

/**
 * Starts the installer download. The link is asked for at the moment of the click because it only
 * works for ten minutes; the browser then saves the file under a name that carries the company's key.
 */
function useAgentDownload() {
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      const installer = await agentAdminApi.getInstaller();
      if (!installer.available || !installer.downloadPath) {
        toast.error("The agent cannot be downloaded yet", { description: installer.reason ?? undefined });
        return;
      }
      const link = document.createElement("a");
      link.href = agentDownloadUrl(installer.downloadPath);
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success("Download started", { description: "Keep the file's name as it is: it carries your company's key." });
    } catch (error) {
      toast.error("The download could not be started", { description: errorText(error) });
    } finally {
      setBusy(false);
    }
  };
  return { busy, download };
}

export function AgentDownloadButton({ label = "Download agent", ...props }: { label?: string } & Omit<ButtonProps, "onClick" | "children">) {
  const { busy, download } = useAgentDownload();
  return (
    <Button {...props} disabled={busy || props.disabled} onClick={() => void download()}>
      <Download className="mr-1.5 h-4 w-4" aria-hidden />
      {busy ? "Preparing…" : label}
    </Button>
  );
}

const STEPS = [
  { title: "Download the installer", text: "It is made for your company, so there is no address or key to type." },
  { title: "Run it on each employee's PC", text: "It needs an administrator on that PC. Do not rename the file first." },
  { title: "Link the Windows login", text: "The PC appears here within a few minutes. Link its login to the employee who uses it." },
];

/** Where a company admin gets the installer, with what to do next. */
export function AgentInstallPanel({ className }: { className?: string }) {
  const query = useQuery(["agent-installer"], agentAdminApi.getInstaller, { staleTime: 5 * 60 * 1000 });
  const installer = query.data;
  return (
    <section aria-label="Install the desktop agent" className={`rounded-lg border bg-card ${className ?? ""}`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-[18px] py-4">
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
          <MonitorDown className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1 basis-56">
          <h2 className="text-[15px] font-semibold">Install the desktop agent</h2>
          {query.error ? (
            <p className="text-sm text-destructive">The installer details could not be loaded. {errorText(query.error)}</p>
          ) : !installer ? (
            <Skeleton className="mt-1 h-4 w-48" />
          ) : installer.available ? (
            <p className="text-sm text-muted-foreground">
              Windows{installer.version ? `, version ${installer.version}` : ""}, {megabytes(installer.sizeBytes)}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">{installer.reason ?? "The installer is not available yet."}</p>
          )}
        </div>
        <AgentDownloadButton disabled={!!installer && !installer.available} />
      </div>
      <ol className="grid gap-x-6 gap-y-3 border-t px-[18px] py-4 md:grid-cols-3">
        {STEPS.map((step, index) => (
          <li key={step.title} className="flex gap-3">
            <span aria-hidden className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold tabular-nums">{index + 1}</span>
            <span className="min-w-0 text-sm">
              <span className="block font-medium">{step.title}</span>
              <span className="block text-muted-foreground">{step.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
