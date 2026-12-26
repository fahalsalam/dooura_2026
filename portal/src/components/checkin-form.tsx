/// <reference path="../types/electron.d.ts" />
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { toast } from 'sonner';
import { CalendarDays, ChevronsRight, Clock3, Loader2, MapPin } from 'lucide-react';
import { sessionService } from '@/services/sessionService';
import { ApiError } from '@/services/api';
import { checkIn, getMyWorkSession } from '@/services/workSession';
import { useAppSelector } from "@/store/hooks";
import { selectAuthUser } from "@/store/authSlice";
import { cn } from '@/lib/utils';

interface CheckInFormProps {
  onCheckIn?: () => void;
  onLogout?: () => void;
}

const THUMB = 48;

function SlideToCheckIn({
  loading,
  onConfirm,
}: {
  loading: boolean;
  onConfirm: () => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const offsetRef = useRef(0);
  const dragging = useRef(false);
  const startX = useRef(0);
  const startOffset = useRef(0);
  const confirmed = useRef(false);
  const [offset, setOffset] = useState(0);

  const maxOffset = () => {
    const width = trackRef.current?.clientWidth ?? 0;
    return Math.max(0, width - THUMB - 8);
  };

  const moveTo = (next: number) => {
    const clamped = Math.min(maxOffset(), Math.max(0, next));
    offsetRef.current = clamped;
    setOffset(clamped);
    return clamped;
  };

  const finish = () => {
    if (confirmed.current || loading) return;
    const limit = maxOffset();
    if (offsetRef.current >= limit * 0.92 && limit > 0) {
      confirmed.current = true;
      moveTo(limit);
      onConfirm();
      return;
    }
    moveTo(0);
  };

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (loading || confirmed.current) return;
    dragging.current = true;
    startX.current = event.clientX;
    startOffset.current = offsetRef.current;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (!dragging.current) return;
    moveTo(startOffset.current + (event.clientX - startX.current));
  };

  const onPointerUp = () => {
    if (!dragging.current) return;
    dragging.current = false;
    finish();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (loading || confirmed.current) return;
    const step = Math.max(24, maxOffset() / 8);
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      moveTo(offsetRef.current + step);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      moveTo(offsetRef.current - step);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      moveTo(maxOffset());
      finish();
    }
  };

  const progress = maxOffset() > 0 ? offset / maxOffset() : 0;

  return (
    <div
      ref={trackRef}
      className="relative h-14 overflow-hidden rounded-2xl border border-indigo-200 bg-indigo-50 dark:border-indigo-800 dark:bg-indigo-950/40"
    >
      <div
        className="absolute inset-y-1 left-1 rounded-xl bg-indigo-600/90"
        style={{ width: offset + THUMB }}
      />
      <span
        className="pointer-events-none absolute inset-0 flex items-center justify-center pl-10 text-[13px] font-semibold text-indigo-700 dark:text-indigo-200"
        style={{ opacity: loading ? 1 : 1 - progress }}
      >
        {loading ? 'Checking in…' : 'Slide to check in'}
      </span>
      <button
        type="button"
        role="slider"
        aria-label="Slide to check in and start work"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        aria-valuetext={loading ? 'Checking in' : 'Slide right to check in'}
        disabled={loading}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        className={cn(
          'absolute left-1 top-1 flex h-12 w-12 touch-none items-center justify-center rounded-xl bg-indigo-600 text-white shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2',
          loading ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
        )}
        style={{ transform: `translateX(${offset}px)` }}
      >
        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <ChevronsRight className="h-5 w-5" />
        )}
      </button>
    </div>
  );
}

export function CheckInForm({ onCheckIn, onLogout: _onLogout }: CheckInFormProps) {
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [slideAttempt, setSlideAttempt] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const user = useAppSelector(selectAuthUser);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // Already checked in, here or on another computer: checking in again would close that session.
  const continueRef = useRef(onCheckIn);
  continueRef.current = onCheckIn;
  useEffect(() => {
    let left = false;
    getMyWorkSession()
      .then((open) => {
        if (left || !open) return;
        sessionService.adoptServerSession(open);
        continueRef.current?.();
      })
      .catch(() => undefined); // The page still works without this check.
    return () => {
      left = true;
    };
  }, []);

  const handleCheckIn = async () => {
    setIsCheckingIn(true);

    try {
      const employeeName = user?.userName ?? "Employee";
      const checkedInAt = await checkIn();

      toast.success('Check-In Successful', {
        description: `Welcome ${employeeName}! Work session started at ${sessionService.formatDisplayTimeOnly(checkedInAt)}`,
        action: {
          label: 'Continue',
          onClick: () => onCheckIn?.(),
        },
      });

      setTimeout(() => {
        onCheckIn?.();
      }, 1500);
    } catch (error) {
      console.error('Check-in failed:', error);

      let errorMessage = 'Unable to start work session. Please try again.';
      let errorDetails = '';

      if (error instanceof ApiError) {
        errorMessage = error.message;
        if (error.errors && Array.isArray(error.errors) && error.errors.length > 0) {
          errorDetails = error.errors.join(', ');
        }
      } else if (error instanceof Error) {
        errorMessage = error.message;
      }

      const fullErrorMessage = errorDetails ? `${errorMessage}: ${errorDetails}` : errorMessage;

      toast.error('Check-In Failed', {
        description: fullErrorMessage,
      });
      setSlideAttempt((n) => n + 1);
    } finally {
      setIsCheckingIn(false);
    }
  };

  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = (user?.userName ?? 'there').trim().split(/\s+/)[0];

  const currentDate = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
  const timeParts = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  const [clock, meridiem] = timeParts.split(' ');

  return (
    <div className="w-full max-w-md rounded-2xl border border-border/60 bg-card p-6 shadow-[0_12px_40px_rgba(15,23,42,0.08)] sm:p-8">
      <div className="mb-6 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-indigo-500" />
          Ready to check in
        </span>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
          {greeting}, {firstName}
        </h1>
        <p className="mt-1 flex items-center justify-center gap-1.5 text-[13px] text-muted-foreground">
          <CalendarDays className="h-3.5 w-3.5 text-indigo-500" />
          {currentDate}
        </p>
      </div>

      <div className="relative mb-6 overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 to-indigo-900 p-6 text-center text-white shadow-sm">
        <div className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-8 -left-4 h-24 w-24 rounded-full bg-white/10" />
        <div className="relative flex items-end justify-center gap-2">
          <span className="font-mono text-5xl font-semibold tabular-nums tracking-tight sm:text-6xl">{clock}</span>
          <span className="mb-1.5 text-lg font-semibold text-white/80">{meridiem}</span>
        </div>
        <div className="relative mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium text-white/90 backdrop-blur">
          <MapPin className="h-3.5 w-3.5" />
          Office Location
        </div>
      </div>

      <div className="mb-6 grid grid-cols-3 gap-2">
        {[
          { value: '9:00 AM', label: 'Start' },
          { value: '8h', label: 'Work' },
          { value: '6:00 PM', label: 'End' },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-border/60 bg-card px-2 py-3 text-center"
          >
            <p className="text-sm font-semibold tabular-nums text-foreground">{item.value}</p>
            <p className="mt-0.5 inline-flex items-center justify-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              <Clock3 className="h-3 w-3 text-indigo-500" />
              {item.label}
            </p>
          </div>
        ))}
      </div>

      <SlideToCheckIn
        key={slideAttempt}
        loading={isCheckingIn}
        onConfirm={() => void handleCheckIn()}
      />

      <p className="mt-4 text-center text-[12px] leading-relaxed text-muted-foreground">
        Slide across to start your session. Breaks, lunch, and work time are tracked automatically.
      </p>
    </div>
  );
}
