import { useState } from "react";
import { Clock } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface LogTimeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLogTime: (hours: number, minutes: number, description: string) => void;
  currentLoggedTime: string;
}

export function LogTimeDialog({
  open,
  onOpenChange,
  onLogTime,
  currentLoggedTime,
}: LogTimeDialogProps) {
  const [hours, setHours] = useState<string>("0");
  const [minutes, setMinutes] = useState<string>("0");
  const [description, setDescription] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const hoursNum = parseInt(hours) || 0;
    const minutesNum = parseInt(minutes) || 0;

    if (hoursNum === 0 && minutesNum === 0) {
      toast.error("Enter the time you worked.");
      return;
    }

    onLogTime(hoursNum, minutesNum, description.trim());
    
    // Reset form
    setHours("0");
    setMinutes("0");
    setDescription("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Log Time</DialogTitle>
          <DialogDescription>
            Log time spent on this task. Current logged time: {currentLoggedTime}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="time-hours">Hours</Label>
              <Input
                id="time-hours"
                type="number"
                min="0"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                placeholder="0"
              />
            </div>
            <div>
              <Label htmlFor="time-minutes">Minutes</Label>
              <Input
                id="time-minutes"
                type="number"
                min="0"
                max="59"
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                placeholder="0"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="time-description">Description (Optional)</Label>
            <Textarea
              id="time-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What did you work on?"
              rows={3}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" className="bg-gray-900 text-white hover:bg-gray-800">
              <Clock className="h-4 w-4 mr-2" />
              Log Time
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

