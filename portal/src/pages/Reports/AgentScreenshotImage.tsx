import { useEffect, useState } from "react";
import { useQuery } from "react-query";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { taskActivityApi } from "@/services/taskActivity";

/**
 * Agent screenshots have no public URL: the bytes are fetched with the user's login
 * and shown from memory. `enabled` false holds the download back, for images not on screen yet.
 */
export function useScreenshotSrc(screenshotId: number, enabled = true) {
  const [src, setSrc] = useState<string | null>(null);
  const query = useQuery(["agent-screenshot", screenshotId], () => taskActivityApi.screenshotImage(screenshotId), {
    enabled,
    staleTime: Infinity,
    cacheTime: 60 * 1000,
    retry: 1,
  });

  useEffect(() => {
    if (!query.data) return;
    const url = URL.createObjectURL(query.data);
    setSrc(url);
    return () => {
      URL.revokeObjectURL(url);
      setSrc(null);
    };
  }, [query.data]);

  return { src, failed: !!query.error, retry: () => void query.refetch() };
}

/** A thumbnail that enlarges on click. */
export function AgentScreenshotImage({ screenshotId, alt, caption }: { screenshotId: number; alt: string; caption: string }) {
  const [open, setOpen] = useState(false);
  const { src, failed } = useScreenshotSrc(screenshotId);

  if (!src) {
    return (
      <div className="flex aspect-video items-center justify-center rounded-md border bg-muted text-[11px] text-muted-foreground">
        {failed ? "Image could not be loaded" : "Loading…"}
      </div>
    );
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} title="Enlarge" className="block w-full">
        <img src={src} alt={alt} className="aspect-video w-full rounded-md border bg-muted object-cover" />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[92vw]">
          <DialogTitle className="truncate pr-8 text-sm">{alt}</DialogTitle>
          <DialogDescription className="text-xs">{caption}</DialogDescription>
          <img src={src} alt={alt} className="max-h-[78vh] w-full object-contain" />
        </DialogContent>
      </Dialog>
    </>
  );
}
