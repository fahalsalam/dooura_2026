import { PanelShimmer } from "@/components/ui/content-shimmer";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export interface MeetingParticipantOption {
  id: number;
  name: string;
}

interface ScheduleMeetingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  meetingTitle: string;
  onMeetingTitleChange: (value: string) => void;
  meetingDate: string;
  onMeetingDateChange: (value: string) => void;
  meetingTime: string;
  onMeetingTimeChange: (value: string) => void;
  participantOptions: MeetingParticipantOption[];
  participantsLoading?: boolean;
  selectedParticipantIds: number[];
  onSelectedParticipantIdsChange: (ids: number[]) => void;
  meetingUrl: string;
  onMeetingUrlChange: (value: string) => void;
  meetingNotes: string;
  onMeetingNotesChange: (value: string) => void;
  hasValidMeetingUrl: boolean;
  onCancel: () => void;
  onSave: () => void;
}

export function ScheduleMeetingDialog({
  open,
  onOpenChange,
  meetingTitle,
  onMeetingTitleChange,
  meetingDate,
  onMeetingDateChange,
  meetingTime,
  onMeetingTimeChange,
  participantOptions,
  participantsLoading = false,
  selectedParticipantIds,
  onSelectedParticipantIdsChange,
  meetingUrl,
  onMeetingUrlChange,
  meetingNotes,
  onMeetingNotesChange,
  hasValidMeetingUrl,
  onCancel,
  onSave,
}: ScheduleMeetingDialogProps) {
  const saveDisabled =
    !meetingTitle.trim() ||
    !meetingDate ||
    !meetingTime ||
    (meetingUrl.trim() !== '' && !hasValidMeetingUrl);

  const toggleParticipant = (userId: number, checked: boolean) => {
    if (checked) {
      onSelectedParticipantIdsChange(
        selectedParticipantIds.includes(userId)
          ? selectedParticipantIds
          : [...selectedParticipantIds, userId]
      );
      return;
    }
    onSelectedParticipantIdsChange(selectedParticipantIds.filter((id) => id !== userId));
  };

  const allSelected =
    participantOptions.length > 0 &&
    participantOptions.every((p) => selectedParticipantIds.includes(p.id));

  const toggleAll = (checked: boolean) => {
    onSelectedParticipantIdsChange(checked ? participantOptions.map((p) => p.id) : []);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>Schedule Meeting</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1.5 md:col-span-2">
              <label className="text-xs font-medium text-muted-foreground">Meeting title</label>
              <Input
                value={meetingTitle}
                onChange={(e) => onMeetingTitleChange(e.target.value)}
                placeholder="Meeting title"
                className="h-9 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Date</label>
              <Input type="date" value={meetingDate} onChange={(e) => onMeetingDateChange(e.target.value)} className="h-9 text-sm" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Time</label>
              <Input type="time" value={meetingTime} onChange={(e) => onMeetingTimeChange(e.target.value)} className="h-9 text-sm" />
            </div>
            <div className="space-y-1.5 md:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-muted-foreground">Participants</label>
                {participantOptions.length > 0 && (
                  <button
                    type="button"
                    className="text-[11px] text-primary hover:underline"
                    onClick={() => toggleAll(!allSelected)}
                  >
                    {allSelected ? 'Clear all' : 'Select all'}
                  </button>
                )}
              </div>
              <div className="rounded-md border bg-slate-50/60 max-h-40 overflow-y-auto">
                {participantsLoading ? (
                  <PanelShimmer rows={3} className="px-2 py-2" />
                ) : participantOptions.length === 0 ? (
                  <p className="text-xs text-muted-foreground px-3 py-3">
                    No project participants found for this project.
                  </p>
                ) : (
                  <ul className="divide-y">
                    {participantOptions.map((participant) => {
                      const checked = selectedParticipantIds.includes(participant.id);
                      return (
                        <li key={participant.id}>
                          <label className="flex items-center gap-2.5 px-3 py-2 cursor-pointer hover:bg-white/80">
                            <Checkbox
                              checked={checked}
                              onCheckedChange={(value) => toggleParticipant(participant.id, value === true)}
                            />
                            <span className="text-sm text-foreground truncate">{participant.name}</span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
              {selectedParticipantIds.length > 0 && (
                <p className="text-[11px] text-muted-foreground">
                  {selectedParticipantIds.length} selected
                </p>
              )}
            </div>
            <div className="space-y-1.5 md:col-span-2">
              <label className="text-xs font-medium text-muted-foreground">Meeting URL</label>
              <Input
                value={meetingUrl}
                onChange={(e) => onMeetingUrlChange(e.target.value)}
                placeholder="Paste Google Meet / Zoom / Teams URL"
                className="h-9 text-sm"
              />
              {meetingUrl.trim() && !hasValidMeetingUrl && (
                <p className="text-[11px] text-destructive">Enter a valid URL (starts with http:// or https://).</p>
              )}
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Agenda / notes</label>
            <Textarea
              value={meetingNotes}
              onChange={(e) => onMeetingNotesChange(e.target.value)}
              placeholder="Add agenda points for this meeting..."
              rows={4}
              className="text-sm"
            />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" size="sm" className="h-8 text-xs" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" size="sm" className="h-8 text-xs" onClick={onSave} disabled={saveDisabled}>
            Add meeting
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
