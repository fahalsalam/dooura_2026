import { useCallback, useEffect, useMemo, useState } from "react";
import { Laptop, Link2, RefreshCw, MonitorSmartphone, UserCheck, AlertCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { parseUtc } from "@/lib/utcDate";
import { agentAdminApi, type AgentMapping, type AgentDevice } from "@/services/agentAdmin";
import { AgentInstallPanel } from "@/components/agent/AgentDownload";
import { getEmployees } from "@/renderer/features/employee/pages/employee-management/service";

interface EmployeeOption { id: number; name: string; email?: string }

const fmt = (s?: string | null) => parseUtc(s)?.toLocaleString() ?? "—";

export default function AgentsPage() {
  const [mappings, setMappings] = useState<AgentMapping[]>([]);
  const [devices, setDevices] = useState<AgentDevice[]>([]);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [onlyUnmapped, setOnlyUnmapped] = useState(false);

  // Map dialog state
  const [editing, setEditing] = useState<AgentMapping | null>(null);
  const [selectedUser, setSelectedUser] = useState<string>("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [m, d] = await Promise.all([
        agentAdminApi.getMappings(onlyUnmapped),
        agentAdminApi.getDevices(),
      ]);
      setMappings(Array.isArray(m) ? m : []);
      setDevices(Array.isArray(d) ? d : []);
    } catch (e: unknown) {
      toast.error("Failed to load agent data", {
        description: e instanceof Error ? e.message : "Check that you are signed in.",
      });
    } finally {
      setLoading(false);
    }
  }, [onlyUnmapped]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    (async () => {
      try {
        const list = (await getEmployees()) as Array<{ id: number; name: string; email?: string }>;
        setEmployees((list ?? []).map((e) => ({ id: e.id, name: e.name, email: e.email })));
      } catch {
        /* dropdown falls back to empty; mapping still possible once employees load */
      }
    })();
  }, []);

  const unmappedCount = useMemo(
    () => mappings.filter((m) => m.userId == null).length,
    [mappings]
  );

  const openMap = (row: AgentMapping) => {
    setEditing(row);
    setSelectedUser(row.userId != null ? String(row.userId) : "");
  };

  const saveMap = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      const userId = selectedUser ? Number(selectedUser) : null;
      await agentAdminApi.mapUser(editing.windowsLogin, userId);
      toast.success(userId ? "Login mapped to employee" : "Mapping cleared");
      setEditing(null);
      await load();
    } catch (e: unknown) {
      toast.error("Could not save mapping", {
        description: e instanceof Error ? e.message : "Please try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-6">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground">
            <MonitorSmartphone className="h-5 w-5 text-primary" />
            Agents &amp; Devices
          </h1>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Link each monitored Windows login to an employee, and see the PCs reporting in.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`mr-2 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      <AgentInstallPanel className="mb-5" />

      <Tabs defaultValue="mappings" className="w-full">
        <TabsList>
          <TabsTrigger value="mappings">
            Identity mapping
            {unmappedCount > 0 && (
              <Badge variant="secondary" className="ml-2 bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                {unmappedCount} to map
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="devices">Devices ({devices.length})</TabsTrigger>
        </TabsList>

        {/* ---- Mappings ---- */}
        <TabsContent value="mappings" className="mt-4">
          <div className="mb-3 flex items-center gap-2">
            <Button
              variant={onlyUnmapped ? "default" : "outline"}
              size="sm"
              onClick={() => setOnlyUnmapped((v) => !v)}
            >
              <AlertCircle className="mr-2 h-3.5 w-3.5" />
              {onlyUnmapped ? "Showing unmapped only" : "Show unmapped only"}
            </Button>
          </div>

          <div className="rounded-xl border border-border/60 bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Windows login</TableHead>
                  <TableHead>Employee</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && (
                  <TableRow><TableCell colSpan={4} className="py-8 text-center text-sm text-muted-foreground">Loading…</TableCell></TableRow>
                )}
                {!loading && mappings.length === 0 && (
                  <TableRow><TableCell colSpan={4} className="py-8 text-center text-sm text-muted-foreground">
                    No logins reported yet. They appear here automatically once an agent sends data.
                  </TableCell></TableRow>
                )}
                {!loading && mappings.map((m) => (
                  <TableRow key={m.mapId}>
                    <TableCell className="font-mono text-[13px]">{m.windowsLogin}</TableCell>
                    <TableCell>
                      {m.userName ? (
                        <span className="text-sm">{m.userName}{m.email ? <span className="text-muted-foreground"> · {m.email}</span> : null}</span>
                      ) : (
                        <span className="text-sm text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {m.userId != null ? (
                        <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                          <UserCheck className="mr-1 h-3 w-3" /> Mapped
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                          Unmapped
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant={m.userId != null ? "ghost" : "default"} onClick={() => openMap(m)}>
                        <Link2 className="mr-1.5 h-3.5 w-3.5" />
                        {m.userId != null ? "Change" : "Map"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {/* ---- Devices ---- */}
        <TabsContent value="devices" className="mt-4">
          <div className="rounded-xl border border-border/60 bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Hostname</TableHead>
                  <TableHead>Machine ID</TableHead>
                  <TableHead>First seen</TableHead>
                  <TableHead>Last seen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && (
                  <TableRow><TableCell colSpan={4} className="py-8 text-center text-sm text-muted-foreground">Loading…</TableCell></TableRow>
                )}
                {!loading && devices.length === 0 && (
                  <TableRow><TableCell colSpan={4} className="py-8 text-center text-sm text-muted-foreground">No devices have reported yet.</TableCell></TableRow>
                )}
                {!loading && devices.map((d) => (
                  <TableRow key={d.deviceId}>
                    <TableCell className="text-sm font-medium">
                      <span className="inline-flex items-center gap-2"><Laptop className="h-4 w-4 text-muted-foreground" />{d.hostname ?? "—"}</span>
                    </TableCell>
                    <TableCell className="font-mono text-[12px] text-muted-foreground">{d.machineId}</TableCell>
                    <TableCell className="text-[13px] text-muted-foreground">{fmt(d.firstSeen)}</TableCell>
                    <TableCell className="text-[13px]">{fmt(d.lastSeen)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>

      {/* ---- Map dialog ---- */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Map login to employee</DialogTitle>
            <DialogDescription>
              New activity captured under <span className="font-mono">{editing?.windowsLogin}</span> will be attributed to the selected employee. Activity already received is not changed.
            </DialogDescription>
          </DialogHeader>

          <div className="py-2">
            <Select value={selectedUser} onValueChange={setSelectedUser}>
              <SelectTrigger>
                <SelectValue placeholder="Select an employee…" />
              </SelectTrigger>
              <SelectContent>
                {employees.map((e) => (
                  <SelectItem key={e.id} value={String(e.id)}>
                    {e.name}{e.email ? ` · ${e.email}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            {editing?.userId != null && (
              <Button variant="outline" onClick={() => { setSelectedUser(""); void saveMapClear(); }} disabled={saving}>
                Clear mapping
              </Button>
            )}
            <Button onClick={() => void saveMap()} disabled={saving || !selectedUser}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );

  async function saveMapClear() {
    if (!editing) return;
    setSaving(true);
    try {
      await agentAdminApi.mapUser(editing.windowsLogin, null);
      toast.success("Mapping cleared");
      setEditing(null);
      await load();
    } catch (e: unknown) {
      toast.error("Could not clear mapping", { description: e instanceof Error ? e.message : "" });
    } finally {
      setSaving(false);
    }
  }
}
