import { WorkSession, BreakSession, SessionEvent, DailyTimeLog } from '@/types/session';
import { User } from '@/services/api';
import type { OpenWorkSession } from './workSession';
import { store } from "@/store";

export class SessionService {
  private currentSession: WorkSession | null = null;
  private eventListeners: ((event: SessionEvent) => void)[] = [];
  private apiSessionId: number | null = null;

  private readonly TOTAL_WORK_HOURS = 9;

  private getCurrentUser(): User | null {
    return store.getState().auth.user;
  }

  constructor() {
    this.loadCurrentSession();
    this.loadApiSessionId();
  }

  // Persisted API session-id so we can restore it after refresh
  private loadApiSessionId(): void {
    const saved = localStorage.getItem("apiSessionId");
    if (!saved) return;
    const parsed = Number(saved);
    if (Number.isFinite(parsed)) {
      this.apiSessionId = parsed;
    }
  }

  // Initialize a new work session
  startSession(employeeId?: string): WorkSession {
    const now = new Date();
    
    // Get employee data from API service or use provided ID
    const userData = this.getCurrentUser();
    const empId = employeeId || (userData ? userData.userId.toString() : 'demo_employee');
    
    this.currentSession = {
      id: `session_${Date.now()}`,
      employeeId: empId,
      checkInTime: now,
      breaks: [],
      lunches: [],
      totalWorkingTime: 0,
      totalBreakTime: 0,
      totalLunchTime: 0,
      isActive: true
    };

    this.saveCurrentSession();
    this.emitEvent({
      type: 'checkin',
      timestamp: now,
      sessionId: this.currentSession.id,
      employeeId: empId
    });

    return this.currentSession;
  }

  /** Takes over the open session the server has, or clears the local one when there is none. */
  adoptServerSession(open: OpenWorkSession | null): void {
    if (!open) {
      this.resetLocalSession();
      return;
    }
    const finished = (type: 'break' | 'lunch') =>
      open.breaks
        .filter((item) => item.type === type)
        .map((item) => ({
          id: `${type}_${item.start.getTime()}`,
          type,
          startTime: item.start,
          endTime: item.end ?? undefined,
          duration: item.end ? item.end.getTime() - item.start.getTime() : undefined,
        }));
    const breaks = finished('break');
    const lunches = finished('lunch');
    const total = (items: BreakSession[]) => items.reduce((sum, item) => sum + (item.duration ?? 0), 0);
    this.currentSession = {
      id: `session_${open.sessionId}`,
      employeeId: this.getEmployeeId(),
      checkInTime: open.checkInTime,
      breaks,
      lunches,
      totalWorkingTime: 0,
      totalBreakTime: total(breaks),
      totalLunchTime: total(lunches),
      isActive: true,
    };
    this.setApiSessionId(open.sessionId);
    this.saveCurrentSession();
  }

  // End current session
  endSession(): WorkSession | null {
    if (!this.currentSession || !this.currentSession.isActive) {
      return null;
    }

    const now = new Date();
    this.currentSession.checkOutTime = now;
    this.currentSession.isActive = false;
    // Checking out during a break ends the break too, as it does on the server.
    for (const item of [...this.currentSession.breaks, ...this.currentSession.lunches]) {
      if (item.endTime) continue;
      item.endTime = now;
      item.duration = now.getTime() - item.startTime.getTime();
    }

    // Calculate final working time
    this.calculateSessionTotals();

    this.saveCurrentSession();
    this.emitEvent({
      type: 'checkout',
      timestamp: now,
      sessionId: this.currentSession.id,
      employeeId: this.currentSession.employeeId,
      data: this.currentSession
    });

    const completedSession = { ...this.currentSession };
    this.currentSession = null;
    this.clearCurrentSession();

    return completedSession;
  }

  // Start a break
  startBreak(type: 'break' | 'lunch' = 'break'): boolean {
    if (!this.currentSession || !this.currentSession.isActive) {
      return false;
    }

    const now = new Date();
    const breakSession: BreakSession = {
      id: `${type}_${Date.now()}`,
      startTime: now,
      type
    };

    if (type === 'break') {
      this.currentSession.breaks.push(breakSession);
    } else {
      this.currentSession.lunches.push(breakSession);
    }

    this.saveCurrentSession();
    this.emitEvent({
      type: type === 'break' ? 'break_start' : 'lunch_start',
      timestamp: now,
      sessionId: this.currentSession.id,
      employeeId: this.currentSession.employeeId,
      data: breakSession
    });

    return true;
  }

  // End a break
  endBreak(type: 'break' | 'lunch' = 'break'): boolean {
    if (!this.currentSession || !this.currentSession.isActive) {
      return false;
    }

    const now = new Date();
    const sessions = type === 'break' ? this.currentSession.breaks : this.currentSession.lunches;
    const activeSession = sessions.find(s => !s.endTime);

    if (!activeSession) {
      return false;
    }

    activeSession.endTime = now;
    activeSession.duration = now.getTime() - activeSession.startTime.getTime();

    this.saveCurrentSession();
    this.emitEvent({
      type: type === 'break' ? 'break_end' : 'lunch_end',
      timestamp: now,
      sessionId: this.currentSession.id,
      employeeId: this.currentSession.employeeId,
      data: activeSession
    });

    return true;
  }

  // Get current session
  getCurrentSession(): WorkSession | null {
    return this.currentSession;
  }

  // Get employee information from API
  getEmployeeInfo(): User | null {
    return this.getCurrentUser();
  }

  // Get employee ID
  getEmployeeId(): string {
    const userData = this.getCurrentUser();
    return userData ? userData.userId.toString() : 'demo_employee';
  }

  // Get employee name
  getEmployeeName(): string {
    const userData = this.getCurrentUser();
    return userData ? userData.userName : 'Demo Employee';
  }

  // Get employee role
  getEmployeeRole(): string {
    const userData = this.getCurrentUser();
    return userData ? userData.role : 'Employee';
  }

  // Get complete user profile with role information
  getUserProfile(): { name: string; email: string; role: string; userId: number | null } | null {
    const userData = this.getCurrentUser();
    if (!userData) {
      return null;
    }
    
    return {
      name: userData.userName,
      email: userData.email,
      role: userData.role,
      userId: userData.userId
    };
  }

  // Get hydrated role context fetched during login from /auth/roles?roleId=...
  getRoleContext() {
    const userData = this.getCurrentUser();
    return userData?.roleContext ?? null;
  }

  // Check if user has specific role
  hasRole(role: string): boolean {
    const userData = this.getCurrentUser();
    return userData ? userData.role.toLowerCase() === role.toLowerCase() : false;
  }

  // Check if user has admin privileges
  isAdmin(): boolean {
    return this.hasRole('admin') || this.hasRole('administrator');
  }

  // Check if user has manager privileges
  isManager(): boolean {
    return this.hasRole('manager') || this.isAdmin();
  }

  // Set API session ID (called after successful API start)
  setApiSessionId(sessionId: number): void {
    this.apiSessionId = sessionId;
    localStorage.setItem("apiSessionId", String(sessionId));
  }

  // Get API session ID
  getApiSessionId(): number | null {
    return this.apiSessionId;
  }

  // Clear API session ID
  clearApiSessionId(): void {
    this.apiSessionId = null;
    localStorage.removeItem("apiSessionId");
  }

  // Update methods for server sync
  updateCheckInTime(checkInTime: Date): void {
    if (this.currentSession) {
      this.currentSession.checkInTime = checkInTime;
      this.saveCurrentSession();
    }
  }

  updateTotalWorkingTime(totalWorkingTime: number): void {
    if (this.currentSession) {
      this.currentSession.totalWorkingTime = totalWorkingTime;
      this.saveCurrentSession();
    }
  }

  updateTotalBreakTime(totalBreakTime: number): void {
    if (this.currentSession) {
      this.currentSession.totalBreakTime = totalBreakTime;
      this.saveCurrentSession();
    }
  }

  updateTotalLunchTime(totalLunchTime: number): void {
    if (this.currentSession) {
      this.currentSession.totalLunchTime = totalLunchTime;
      this.saveCurrentSession();
    }
  }

  updateCurrentActivityStartTime(startTime: Date): void {
    // This would be used to track when the current activity started
    // For now, we'll store it as a property on the current session
    if (this.currentSession) {
      (this.currentSession as any).currentActivityStartTime = startTime;
      this.saveCurrentSession();
    }
  }

  // Get current working time (excluding breaks and lunches)
  getCurrentWorkingTime(): number {
    if (!this.currentSession || !this.currentSession.isActive) {
      return 0;
    }

    const now = new Date();
    let totalBreakTime = 0;
    let totalLunchTime = 0;
    let currentBreakTime = 0;

    // Calculate completed break time
    this.currentSession.breaks.forEach(breakSession => {
      if (breakSession.endTime) {
        totalBreakTime += breakSession.duration || 0;
      } else {
        currentBreakTime += now.getTime() - breakSession.startTime.getTime();
      }
    });

    // Calculate completed lunch time
    this.currentSession.lunches.forEach(lunchSession => {
      if (lunchSession.endTime) {
        totalLunchTime += lunchSession.duration || 0;
      } else {
        currentBreakTime += now.getTime() - lunchSession.startTime.getTime();
      }
    });

    const totalElapsedTime = now.getTime() - this.currentSession.checkInTime.getTime();
    const workingTime = totalElapsedTime - totalBreakTime - totalLunchTime - currentBreakTime;

    return Math.max(0, workingTime);
  }

  // Get current break time (if on break)
  getCurrentBreakTime(): number {
    if (!this.currentSession || !this.currentSession.isActive) {
      return 0;
    }

    const now = new Date();
    const activeBreak = this.currentSession.breaks.find(b => !b.endTime);
    const activeLunch = this.currentSession.lunches.find(l => !l.endTime);

    if (activeBreak) {
      return now.getTime() - activeBreak.startTime.getTime();
    }
    if (activeLunch) {
      return now.getTime() - activeLunch.startTime.getTime();
    }

    return 0;
  }

  // Get current state
  getCurrentState(): 'working' | 'break' | 'lunch' {
    if (!this.currentSession || !this.currentSession.isActive) {
      return 'working';
    }

    const activeBreak = this.currentSession.breaks.find(b => !b.endTime);
    const activeLunch = this.currentSession.lunches.find(l => !l.endTime);

    if (activeLunch) return 'lunch';
    if (activeBreak) return 'break';
    return 'working';
  }

  // Calculate session totals
  private calculateSessionTotals(): void {
    if (!this.currentSession) return;

    this.currentSession.totalBreakTime = this.currentSession.breaks.reduce(
      (total, breakSession) => total + (breakSession.duration || 0), 0
    );

    this.currentSession.totalLunchTime = this.currentSession.lunches.reduce(
      (total, lunchSession) => total + (lunchSession.duration || 0), 0
    );

    if (this.currentSession.checkOutTime) {
      const totalElapsedTime = this.currentSession.checkOutTime.getTime() - this.currentSession.checkInTime.getTime();
      this.currentSession.totalWorkingTime = totalElapsedTime - this.currentSession.totalBreakTime - this.currentSession.totalLunchTime;
    }
  }

  // Get daily time log
  getDailyTimeLog(date?: Date): DailyTimeLog {
    const targetDate = date || new Date();
    const dateStr = targetDate.toISOString().split('T')[0];
    
    // In a real app, this would fetch from API/database
    // For now, return current session data
    const sessions = this.currentSession ? [this.currentSession] : [];
    
    const totalWorkingHours = this.formatHours(sessions.reduce((total, session) => total + session.totalWorkingTime, 0));
    const totalBreakHours = this.formatHours(sessions.reduce((total, session) => total + session.totalBreakTime, 0));
    const totalLunchHours = this.formatHours(sessions.reduce((total, session) => total + session.totalLunchTime, 0));

    return {
      date: dateStr,
      sessions,
      totalWorkingHours,
      totalBreakHours,
      totalLunchHours,
      status: this.getDailyStatus(totalWorkingHours)
    };
  }

  // Format milliseconds to hours
  private formatHours(milliseconds: number): number {
    return Math.round((milliseconds / (1000 * 60 * 60)) * 100) / 100;
  }

  // Format time for display
  formatDisplayTime(milliseconds: number): string {
    const totalSeconds = Math.floor(milliseconds / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    
    if (hours > 0) {
      return `${hours}h ${minutes}m ${seconds}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds}s`;
    } else {
      return `${seconds}s`;
    }
  }

  // Format date for display
  formatDisplayDate(date: Date): string {
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }

  // Format time for display
  formatDisplayTimeOnly(date: Date): string {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
  }

  // Get daily status
  private getDailyStatus(workingHours: number): 'incomplete' | 'complete' | 'overtime' {
    if (workingHours < this.TOTAL_WORK_HOURS) return 'incomplete';
    if (workingHours > this.TOTAL_WORK_HOURS) return 'overtime';
    return 'complete';
  }

  // Event system
  addEventListener(callback: (event: SessionEvent) => void): void {
    this.eventListeners.push(callback);
  }

  removeEventListener(callback: (event: SessionEvent) => void): void {
    this.eventListeners = this.eventListeners.filter(cb => cb !== callback);
  }

  private emitEvent(event: SessionEvent): void {
    this.eventListeners.forEach(callback => callback(event));
  }

  // Local storage methods
  private saveCurrentSession(): void {
    if (this.currentSession) {
      localStorage.setItem('currentSession', JSON.stringify(this.currentSession));
    }
  }

  /**
   * True when a check-in belongs to an earlier calendar day than now.
   *
   * Working time is derived as `now - checkInTime`, so a session that was never
   * checked out keeps accumulating across days: a check-in left open from
   * September 1st read as "140h 47m" of working time on the 7th, which then fed
   * the daily-goal bar ("141 of 8 hours completed") and every stat built on it.
   * A work session is a single day by definition — anything older was abandoned,
   * not resumed.
   */
  private isStale(checkInTime: Date): boolean {
    if (isNaN(checkInTime.getTime())) return true;
    const now = new Date();
    return (
      checkInTime.getFullYear() !== now.getFullYear() ||
      checkInTime.getMonth() !== now.getMonth() ||
      checkInTime.getDate() !== now.getDate()
    );
  }

  private loadCurrentSession(): void {
    const saved = localStorage.getItem('currentSession');
    if (saved) {
      try {
        const session = JSON.parse(saved);
        // Convert date strings back to Date objects
        session.checkInTime = new Date(session.checkInTime);

        // Never resume yesterday's session — drop it so the employee starts from
        // a clean check-in instead of inheriting a timer that has been running
        // for days. The server row is closed by SP_WorkSession on the next
        // check-in, so nothing is lost by forgetting it here.
        if (!session.checkOutTime && this.isStale(session.checkInTime)) {
          console.warn(
            `[session] discarding stale session from ${session.checkInTime.toISOString()} — never checked out`
          );
          this.currentSession = null;
          localStorage.removeItem('currentSession');
          localStorage.removeItem('apiSessionId');
          this.apiSessionId = null;
          return;
        }
        if (session.checkOutTime) {
          session.checkOutTime = new Date(session.checkOutTime);
        }
        session.breaks = session.breaks.map((b: any) => ({
          ...b,
          startTime: new Date(b.startTime),
          endTime: b.endTime ? new Date(b.endTime) : undefined
        }));
        session.lunches = session.lunches.map((l: any) => ({
          ...l,
          startTime: new Date(l.startTime),
          endTime: l.endTime ? new Date(l.endTime) : undefined
        }));
        this.currentSession = session;
      } catch (error) {
        console.error('Error loading session:', error);
        this.clearCurrentSession();
      }
    }
  }

  private clearCurrentSession(): void {
    localStorage.removeItem('currentSession');
  }

  /**
   * Wipe every trace of the work session - memory and both localStorage keys.
   *
   * Needed on logout. Previously nothing outside this class could clear the
   * session (clearCurrentSession is private and logout only cleared the auth
   * token), so signing back in restored 'currentSession' from localStorage and
   * the clock carried on from where it had been left.
   */
  resetLocalSession(): void {
    this.currentSession = null;
    this.apiSessionId = null;
    localStorage.removeItem('currentSession');
    localStorage.removeItem('apiSessionId');
  }
}

// Export singleton instance
export const sessionService = new SessionService();
