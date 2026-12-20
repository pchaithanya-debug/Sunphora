"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, CheckCircle2, Play, Plus, RefreshCw, ShieldCheck, Wrench } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { qk } from "@/lib/query-keys";
import { useAuth } from "@/lib/auth";
import { decimal, dueLabel, formatDate, formatDateTime, formatTime, integer, timeAgo, titleCase } from "@/lib/format";
import { SENSOR_COLORS, SENSOR_LABELS, SENSOR_UNITS, healthCategoryFromScore, healthTone } from "@/lib/labels";
import { refName } from "@/lib/utils";
import type {
  Alert,
  InstallationDetail,
  MaintenanceRequest,
  ReadingPoint,
  SensorType,
  SimulationCatalogItem,
  SimulationScenario,
} from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { ErrorPanel, SectionCard } from "@/components/query-state";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { Progress, Skeleton, Switch } from "@/components/ui/misc";
import { Tabs } from "@/components/ui/tabs";
import { AreaTrend } from "@/components/charts";
import { AlertSeverityBadge, AlertStatusBadge, MaintenanceStatusBadge, OperationalBadge, PriorityBadge } from "@/components/status-badge";

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "telemetry", label: "Telemetry" },
  { value: "maintenance", label: "Alert & maintenance" },
  { value: "simulation", label: "Simulation" },
];

const RANGE_DAYS: Record<string, number> = { "24h": 1, "7d": 7, "30d": 30 };

interface ScenarioHistoryRow {
  _id?: string;
  scenario: SimulationScenario;
  active: boolean;
  startedAt: string;
  endedAt?: string | null;
  note?: string | null;
  startedBy?: { name?: string } | null;
}

export default function InstallationDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const router = useRouter();
  const [tab, setTab] = useState("overview");

  const detail = useQuery({
    queryKey: qk.installation(id),
    queryFn: () => api.get<InstallationDetail>(`/installations/${id}`),
    enabled: Boolean(id),
  });

  const installation = detail.data?.installation;
  const isManager = user && ["SUPER_ADMIN", "OWNER"].includes(user.role);
  const canRaise = user && ["SUPER_ADMIN", "OWNER", "FARMER"].includes(user.role);

  const deactivate = useMutation({
    mutationFn: () => api.post(`/installations/${id}/deactivate`),
    onSuccess: () => {
      toast.success("Installation deactivated");
      queryClient.invalidateQueries({ queryKey: qk.installation(id) });
      queryClient.invalidateQueries({ queryKey: qk.installations() });
      queryClient.invalidateQueries({ queryKey: qk.dashboard });
      queryClient.invalidateQueries({ queryKey: qk.alertsAll });
      queryClient.invalidateQueries({ queryKey: qk.maintenanceAll });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const activate = useMutation({
    mutationFn: () => api.post(`/installations/${id}/activate`),
    onSuccess: () => {
      toast.success("Installation activated");
      queryClient.invalidateQueries({ queryKey: qk.installation(id) });
      queryClient.invalidateQueries({ queryKey: qk.installations() });
      queryClient.invalidateQueries({ queryKey: qk.dashboard });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const removeInstallation = useMutation({
    mutationFn: () => api.del(`/installations/${id}/permanent`),
    onSuccess: () => {
      toast.success("Installation deleted");
      queryClient.invalidateQueries({ queryKey: qk.installations() });
      queryClient.invalidateQueries({ queryKey: qk.dashboard });
      router.push("/installations");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const latest = useMemo(() => {
    const map: Partial<Record<SensorType, { value: number; unit: string; recordedAt: string }>> = {};
    for (const reading of detail.data?.latestReadings ?? []) {
      map[reading.sensorType] = { value: reading.value, unit: reading.unit, recordedAt: reading.recordedAt };
    }
    return map;
  }, [detail.data?.latestReadings]);

  const defaultSensor = useMemo<SensorType>(() => {
    if (installation?.type === "COLD_STORAGE" && latest.TEMPERATURE) return "TEMPERATURE";
    if (installation?.type === "WATER_PUMP" && latest.FLOW) return "FLOW";
    return (Object.keys(latest)[0] as SensorType | undefined) ?? "TEMPERATURE";
  }, [installation?.type, latest]);

  const [sensorType, setSensorType] = useState<SensorType | "">("");
  const [range, setRange] = useState("24h");
  const activeSensor: SensorType = (sensorType || defaultSensor) as SensorType;

  const telemetry = useQuery({
    queryKey: qk.readings(id, { sensorType: activeSensor, range }),
    queryFn: () => {
      const days = RANGE_DAYS[range] ?? 1;
      const from = new Date(Date.now() - days * 86400000).toISOString();
      return api.get<ReadingPoint[]>(`/installations/${id}/readings`, {
        sensorType: activeSensor,
        from,
        bucket: range === "24h" ? "hour" : "day",
        limit: 2000,
      });
    },
    enabled: Boolean(id) && Boolean(installation) && tab === "telemetry",
  });

  const chartData = useMemo(
    () =>
      [...(telemetry.data ?? [])]
        .sort((a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime())
        .map((point) => ({
          label: range === "24h" ? formatTime(point.recordedAt) : formatDate(point.recordedAt, "dd MMM"),
          value: point.value,
        })),
    [telemetry.data, range],
  );

  const maintenance = useQuery({
    queryKey: qk.maintenance({ installation: id, limit: 8 }),
    queryFn: () => api.getWithMeta<MaintenanceRequest[]>("/maintenance", { installation: id, limit: 8 }),
    enabled: Boolean(id) && tab === "maintenance",
  });

  const catalog = useQuery({
    queryKey: qk.simulationCatalog,
    queryFn: () => api.get<SimulationCatalogItem[]>("/simulation/catalog"),
    enabled: Boolean(id) && tab === "simulation" && Boolean(isManager),
  });

  const simulationHistory = useQuery({
    queryKey: qk.simulationHistory(id),
    queryFn: () => api.get<ScenarioHistoryRow[]>(`/installations/${id}/simulation/history`),
    enabled: Boolean(id) && tab === "simulation",
  });

  const [scenario, setScenario] = useState<SimulationScenario>("NORMAL");
  const [scenarioNote, setScenarioNote] = useState("");

  const applyScenario = useMutation({
    mutationFn: () => api.put(`/installations/${id}/simulation`, { scenario, note: scenarioNote || undefined }),
    onSuccess: () => {
      toast.success("Simulation scenario updated");
      setScenarioNote("");
      queryClient.invalidateQueries({ queryKey: qk.installation(id) });
      queryClient.invalidateQueries({ queryKey: qk.simulationHistory(id) });
      queryClient.invalidateQueries({ queryKey: qk.dashboard });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const toggleSimulation = useMutation({
    mutationFn: (enabled: boolean) => api.patch(`/installations/${id}/simulation/enabled`, { enabled }),
    onSuccess: () => {
      toast.success("Simulation setting updated");
      queryClient.invalidateQueries({ queryKey: qk.installation(id) });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const tick = useMutation({
    mutationFn: () => api.post(`/installations/${id}/simulate`),
    onSuccess: () => {
      toast.success("Simulated telemetry generated");
      queryClient.invalidateQueries({ queryKey: qk.installation(id) });
      queryClient.invalidateQueries({ queryKey: qk.dashboard });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const alertAction = useMutation({
    mutationFn: ({ alertId, action }: { alertId: string; action: "acknowledge" | "resolve" }) =>
      api.post<Alert>(`/alerts/${alertId}/${action}`, {}),
    onSuccess: (_data, variables) => {
      toast.success(variables.action === "acknowledge" ? "Alert acknowledged" : "Alert resolved");
      queryClient.invalidateQueries({ queryKey: qk.installation(id) });
      queryClient.invalidateQueries({ queryKey: qk.alertsAll });
      queryClient.invalidateQueries({ queryKey: qk.dashboard });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const [raiseOpen, setRaiseOpen] = useState(false);
  const [requestTitle, setRequestTitle] = useState("");
  const [requestDescription, setRequestDescription] = useState("");
  const [requestPriority, setRequestPriority] = useState("MEDIUM");
  const [requestDue, setRequestDue] = useState("");
  const [requestError, setRequestError] = useState<string | null>(null);

  const createRequest = useMutation({
    mutationFn: () =>
      api.post<MaintenanceRequest>("/maintenance", {
        installation: id,
        title: requestTitle.trim(),
        description: requestDescription.trim() || undefined,
        priority: requestPriority,
        dueDate: requestDue || undefined,
      }),
    onSuccess: (request) => {
      toast.success("Maintenance request raised");
      setRaiseOpen(false);
      setRequestTitle("");
      setRequestDescription("");
      setRequestPriority("MEDIUM");
      setRequestDue("");
      setRequestError(null);
      queryClient.invalidateQueries({ queryKey: qk.installation(id) });
      queryClient.invalidateQueries({ queryKey: qk.maintenanceAll });
      queryClient.invalidateQueries({ queryKey: qk.dashboard });
      void request;
    },
    onError: (error: Error) => setRequestError(error.message),
  });

  if (detail.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24 w-full" />
          ))}
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (detail.isError || !installation) {
    return (
      <div className="space-y-4">
        <PageHeader title="Installation" backHref="/installations" backLabel="Back to installations" />
        <ErrorPanel error={detail.error} onRetry={() => detail.refetch()} />
      </div>
    );
  }

  const health = detail.data?.health ?? null;
  const category = health ? health.category : healthCategoryFromScore(installation.lastHealthScore);
  const applicableCatalog = (catalog.data ?? []).filter((item) => item.appliesTo.includes(installation.type));

  return (
    <div className="space-y-5">
      <PageHeader
        title={installation.name}
        description={`${installation.code} · ${titleCase(installation.type)}`}
        backHref="/installations"
        backLabel="Back to installations"
        meta={
          <>
            <OperationalBadge status={installation.operationalStatus} />
            <Badge tone={healthTone(category)}>Health {health?.score ?? installation.lastHealthScore ?? "—"}</Badge>
            {installation.active ? <Badge tone="neutral">Active</Badge> : <Badge tone="warning">Inactive</Badge>}
            {installation.simulation?.enabled ? (
              <Badge tone="violet">Simulation · {titleCase(installation.simulation.scenario)}</Badge>
            ) : null}
          </>
        }
        actions={
          <>
            {isManager ? (
              <Button
                variant="secondary"
                onClick={() => tick.mutate()}
                isLoading={tick.isPending}
                leftIcon={<RefreshCw className="h-4 w-4" />}
              >
                Simulate tick
              </Button>
            ) : null}
            {isManager ? (
              installation.active ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    if (window.confirm(`Deactivate ${installation.name}? It will be marked inactive and stop monitoring.`)) deactivate.mutate();
                  }}
                  isLoading={deactivate.isPending}
                >
                  Deactivate
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  onClick={() => activate.mutate()}
                  isLoading={activate.isPending}
                >
                  Activate
                </Button>
              )
            ) : null}
            {isManager ? (
              <Button
                variant="danger"
                onClick={() => {
                  if (window.confirm(`Permanently delete ${installation.name}? This removes the installation and its related alerts, readings, maintenance, and schedules. Installations with financing records cannot be deleted.`)) removeInstallation.mutate();
                }}
                isLoading={removeInstallation.isPending}
              >
                Delete
              </Button>
            ) : null}
            {canRaise ? (
              <Button onClick={() => setRaiseOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
                Raise maintenance
              </Button>
            ) : null}
          </>
        }
      />

      <Tabs tabs={TABS} value={tab} onChange={setTab} className="w-fit" />

      {tab === "overview" ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                { type: "TEMPERATURE", label: "Temperature" },
                { type: "HUMIDITY", label: "Humidity" },
                { type: "BATTERY", label: "Battery" },
                { type: "SOLAR_POWER", label: "Solar power" },
                { type: "FLOW", label: "Water flow" },
                { type: "MOTOR_TEMP", label: "Motor temp" },
                { type: "DOOR", label: "Door" },
                { type: "COOLING", label: "Cooling" },
              ] as const
            ).map(({ type, label }) => {
              const reading = latest[type];
              if (!reading) return null;
              const value =
                type === "SOLAR_POWER" ? `${decimal(reading.value / 1000, 1)} kW` : `${decimal(reading.value, 1)} ${reading.unit}`;
              return (
                <div key={type} className="rounded-xl border border-ink-200 bg-surface p-4 shadow-card">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-500">{label}</p>
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: SENSOR_COLORS[type] }} />
                  </div>
                  <p className="mt-2 text-xl font-semibold text-ink-900">{value}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{timeAgo(reading.recordedAt)}</p>
                </div>
              );
            })}
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <SectionCard title="Equipment health" description={health?.summary ?? "Latest computed health assessment"}>
              <div className="flex items-center gap-4">
                <div className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-brand-100">
                  <div className="text-center">
                    <p className="text-xl font-semibold text-ink-900">{health?.score ?? installation.lastHealthScore ?? "—"}</p>
                    <p className="text-[9px] uppercase tracking-wide text-slate-400">/ 100</p>
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <Badge tone={healthTone(category)}>{titleCase(category)}</Badge>
                  <p className="mt-2 text-xs text-slate-500">
                    {health?.calculatedAt ? `Updated ${timeAgo(health.calculatedAt)}` : "Not yet computed"}
                  </p>
                </div>
              </div>
              {health?.factors?.length ? (
                <div className="mt-4 space-y-2">
                  {health.factors.map((factor) => (
                    <div key={factor.key}>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-600">{factor.label}</span>
                        <span className="font-medium text-ink-800">{factor.score}</span>
                      </div>
                      <Progress
                        value={factor.score}
                        tone={factor.score >= 85 ? "brand" : factor.score >= 70 ? "info" : factor.score >= 50 ? "warning" : "danger"}
                        className="mt-1"
                      />
                    </div>
                  ))}
                </div>
              ) : null}
              {health?.suggestedActions?.length ? (
                <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2">
                  <p className="text-[11px] font-semibold text-amber-800">Suggested actions</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-amber-700">
                    {health.suggestedActions.map((action) => (
                      <li key={action}>{action}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </SectionCard>

            <SectionCard title="Asset specification" description={titleCase(installation.type)}>
              <dl className="space-y-2 text-xs">
                <DetailRow label="Manufacturer" value={installation.manufacturer || "—"} />
                <DetailRow label="Solar capacity" value={installation.capacityKwp ? `${decimal(installation.capacityKwp, 1)} kWp` : "—"} />
                <DetailRow label="Installed" value={formatDate(installation.installedAt)} />
                {installation.type === "COLD_STORAGE" ? (
                  <>
                    <DetailRow label="Capacity" value={installation.coldStorage?.capacityTonnes ? `${integer(installation.coldStorage.capacityTonnes)} tonnes` : "—"} />
                    <DetailRow label="Product" value={installation.coldStorage?.product || "—"} />
                    <DetailRow
                      label="Temperature band"
                      value={
                        installation.coldStorage?.minTemperature !== undefined && installation.coldStorage?.maxTemperature !== undefined
                          ? `${installation.coldStorage.minTemperature}°C – ${installation.coldStorage.maxTemperature}°C`
                          : "—"
                      }
                    />
                    <DetailRow label="Cooling unit" value={installation.coldStorage?.coolingUnitModel || "—"} />
                  </>
                ) : (
                  <>
                    <DetailRow label="Pump model" value={installation.waterPump?.pumpModel || "—"} />
                    <DetailRow label="Rated flow" value={installation.waterPump?.ratedFlowLpm ? `${decimal(installation.waterPump.ratedFlowLpm, 1)} L/min` : "—"} />
                    <DetailRow label="Head" value={installation.waterPump?.headMeters ? `${decimal(installation.waterPump.headMeters, 1)} m` : "—"} />
                    <DetailRow label="Motor rating" value={installation.waterPump?.motorRatedKw ? `${decimal(installation.waterPump.motorRatedKw, 1)} kW` : "—"} />
                    <DetailRow label="Total operating hours" value={installation.waterPump?.totalOperatingHours ? decimal(installation.waterPump.totalOperatingHours, 0) : "—"} />
                  </>
                )}
              </dl>
            </SectionCard>

            <SectionCard title="Ownership & location" description="Stakeholders and site coordinates">
              <dl className="space-y-2 text-xs">
                <DetailRow label="Owner" value={refName(installation.owner) || "—"} />
                <DetailRow label="Farmer" value={installation.farmer ? refName(installation.farmer) || "—" : "Not assigned"} />
                <DetailRow
                  label="Address"
                  value={[installation.location.village, installation.location.district, installation.location.state].filter(Boolean).join(", ") || "—"}
                />
                <DetailRow
                  label="Coordinates"
                  value={`${decimal(installation.location.latitude, 4)}, ${decimal(installation.location.longitude, 4)}`}
                />
              </dl>
            </SectionCard>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="Sensors" description={`${detail.data?.sensors.length ?? 0} provisioned devices`}>
              <div className="space-y-2">
                {(detail.data?.sensors ?? []).map((sensor) => {
                  const reading = latest[sensor.type];
                  return (
                    <div key={sensor.id} className="flex items-center justify-between rounded-lg border border-ink-100 px-3 py-2">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: SENSOR_COLORS[sensor.type] }} />
                        <div>
                          <p className="text-xs font-medium text-ink-800">{SENSOR_LABELS[sensor.type]}</p>
                          <p className="text-[10px] text-slate-400">{sensor.code}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-semibold text-ink-900">
                          {reading ? `${decimal(reading.value, 1)} ${reading.unit}` : "No data"}
                        </p>
                        <Badge tone={sensor.status === "ONLINE" ? "success" : "neutral"} className="mt-0.5">
                          {titleCase(sensor.status)}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            </SectionCard>

            <SectionCard title="Preventive schedules" description="Auto-generated service cadence">
              <div className="space-y-2">
                {(detail.data?.schedules ?? []).length === 0 ? (
                  <p className="text-xs text-slate-400">No active schedules.</p>
                ) : (
                  detail.data?.schedules.map((schedule) => (
                    <div key={schedule.id} className="rounded-lg border border-ink-100 px-3 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-ink-800">{schedule.name}</p>
                        <Badge tone={schedule.overdue ? "danger" : "neutral"}>
                          {schedule.basis === "DATE"
                            ? dueLabel(schedule.remainingDays ?? null)
                            : schedule.remainingHours !== undefined && schedule.remainingHours !== null
                              ? `${decimal(schedule.remainingHours, 0)} h left`
                              : "—"}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {schedule.basis === "DATE"
                          ? `Every ${schedule.intervalDays ?? "—"} days · next ${formatDate(schedule.nextDueDate)}`
                          : `Every ${schedule.intervalHours ?? "—"} hours · next at ${decimal(schedule.nextDueHours ?? 0, 0)} h`}
                      </p>
                    </div>
                  ))
                )}
              </div>

              {detail.data?.health?.suggestedActions?.length ? (
                <div className="mt-3 flex items-start gap-2 rounded-lg bg-brand-50 px-3 py-2">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 text-brand-600" />
                  <p className="text-[11px] text-brand-800">Preventive maintenance keeps health scores above 85.</p>
                </div>
              ) : null}
            </SectionCard>
          </div>
        </div>
      ) : null}

      {tab === "telemetry" ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-ink-200 bg-surface p-3 shadow-card sm:flex-row sm:items-end">
            <Field label="Sensor" className="w-full sm:w-52" htmlFor="sensor">
              <Select id="sensor" value={activeSensor} onChange={(event) => setSensorType(event.target.value as SensorType)}>
                {(Object.keys(latest) as SensorType[]).map((type) => (
                  <option key={type} value={type}>
                    {SENSOR_LABELS[type]}
                  </option>
                ))}
                {(Object.keys(latest) as SensorType[]).length === 0 ? <option value="">No sensors</option> : null}
              </Select>
            </Field>
            <Field label="Range" className="w-full sm:w-40" htmlFor="range">
              <Select id="range" value={range} onChange={(event) => setRange(event.target.value)}>
                <option value="24h">Last 24 hours</option>
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
              </Select>
            </Field>
            <div className="sm:ml-auto">
              <Badge tone="neutral">
                {SENSOR_LABELS[activeSensor]} · {SENSOR_UNITS[activeSensor] || "state"}
              </Badge>
            </div>
          </div>

          <SectionCard
            title={`${SENSOR_LABELS[activeSensor]} history`}
            description={range === "24h" ? "Hourly averages" : "Daily averages"}
          >
            {telemetry.isError ? (
              <ErrorPanel error={telemetry.error} onRetry={() => telemetry.refetch()} />
            ) : telemetry.isPending ? (
              <Skeleton className="h-64 w-full" />
            ) : chartData.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-slate-400">
                No readings captured in this window.
              </div>
            ) : (
              <AreaTrend
                data={chartData}
                xKey="label"
                series={[{ key: "value", label: SENSOR_LABELS[activeSensor], color: SENSOR_COLORS[activeSensor] }]}
                height={280}
                valueFormatter={(value) => decimal(value, 1)}
              />
            )}
          </SectionCard>

          <SectionCard title="All sensors" description="Provisioned telemetry points">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-ink-50/70">
                  <tr className="text-left text-[10px] uppercase tracking-wide text-slate-500">
                    <th className="px-3 py-2 font-semibold">Sensor</th>
                    <th className="px-3 py-2 font-semibold">Code</th>
                    <th className="px-3 py-2 font-semibold">Last value</th>
                    <th className="px-3 py-2 font-semibold">Status</th>
                    <th className="px-3 py-2 font-semibold">Last seen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {(detail.data?.sensors ?? []).map((sensor) => (
                    <tr key={sensor.id}>
                      <td className="px-3 py-2">
                        <span className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: SENSOR_COLORS[sensor.type] }} />
                          {SENSOR_LABELS[sensor.type]}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-xs text-slate-500">{sensor.code}</td>
                      <td className="px-3 py-2 text-ink-700">
                        {sensor.lastValue === null || sensor.lastValue === undefined
                          ? "—"
                          : `${decimal(sensor.lastValue, 1)} ${sensor.unit}`}
                      </td>
                      <td className="px-3 py-2">
                        <Badge tone={sensor.status === "ONLINE" ? "success" : "neutral"} dot>
                          {titleCase(sensor.status)}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-xs text-slate-500">{sensor.lastSeenAt ? timeAgo(sensor.lastSeenAt) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </div>
      ) : null}

      {tab === "maintenance" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <SectionCard
            title="Open alerts"
            description={`${detail.data?.openAlerts.length ?? 0} unresolved`}
            action={
              <Link href="/alerts" className="text-xs font-semibold text-brand-700 hover:text-brand-800">
                All alerts
              </Link>
            }
          >
            <div className="space-y-2">
              {(detail.data?.openAlerts ?? []).length === 0 ? (
                <div className="flex items-center gap-2 rounded-lg bg-brand-50 px-3 py-3 text-xs text-brand-800">
                  <CheckCircle2 className="h-4 w-4" /> No open alerts. Equipment operating normally.
                </div>
              ) : (
                detail.data?.openAlerts.map((alert) => (
                  <div key={alert.id ?? alert._id} className="rounded-lg border border-ink-100 px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <AlertSeverityBadge severity={alert.severity} />
                      <AlertStatusBadge status={alert.status} />
                      <span className="ml-auto text-[10px] text-slate-400">{timeAgo(alert.firstSeenAt)}</span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-ink-900">{alert.title}</p>
                    <p className="text-xs text-slate-500">{alert.message}</p>
                    <div className="mt-2 flex gap-2">
                      {alert.status === "OPEN" ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            alertAction.mutate({ alertId: alert.id ?? (alert._id as string), action: "acknowledge" })
                          }
                          isLoading={alertAction.isPending}
                        >
                          Acknowledge
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => alertAction.mutate({ alertId: alert.id ?? (alert._id as string), action: "resolve" })}
                        isLoading={alertAction.isPending}
                      >
                        Resolve
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </SectionCard>

          <SectionCard
            title="Maintenance requests"
            description="Work orders for this site"
            action={
              <Link href="/maintenance" className="text-xs font-semibold text-brand-700 hover:text-brand-800">
                All requests
              </Link>
            }
          >
            {maintenance.isPending ? (
              <Skeleton className="h-32 w-full" />
            ) : (maintenance.data?.data ?? []).length === 0 ? (
              <div className="flex items-center gap-2 rounded-lg bg-ink-50 px-3 py-3 text-xs text-slate-500">
                <Wrench className="h-4 w-4" /> No maintenance requests recorded.
              </div>
            ) : (
              <div className="space-y-2">
                {(maintenance.data?.data ?? []).map((request) => (
                  <Link
                    key={request.id ?? request._id}
                    href={`/maintenance/${request.id ?? request._id}`}
                    className="block rounded-lg border border-ink-100 px-3 py-2.5 transition-colors hover:border-brand-200 hover:bg-brand-50/40"
                  >
                    <div className="flex items-center gap-2">
                      <MaintenanceStatusBadge status={request.status} />
                      <PriorityBadge priority={request.priority} />
                      <span className="ml-auto text-[10px] text-slate-400">{request.code}</span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-ink-900">{request.title}</p>
                    <p className="text-xs text-slate-500">
                      {request.assignedTechnician ? `Assigned to ${refName(request.assignedTechnician)}` : "Unassigned"}
                      {request.dueDate ? ` · due ${formatDate(request.dueDate)}` : ""}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      ) : null}

      {tab === "simulation" ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <SectionCard
              title="Simulation control"
              description="Inject realistic operating conditions into the built-in simulator."
            >
              {!isManager ? (
                <p className="text-sm text-slate-500">Only administrators and owners can control simulation scenarios.</p>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between rounded-lg border border-ink-100 px-3 py-2.5">
                    <div>
                      <p className="text-sm font-medium text-ink-900">Simulation enabled</p>
                      <p className="text-xs text-slate-500">When disabled, hardware telemetry is expected.</p>
                    </div>
                    <Switch
                      checked={Boolean(installation.simulation?.enabled)}
                      onCheckedChange={(checked) => toggleSimulation.mutate(checked)}
                      disabled={toggleSimulation.isPending}
                      label="Toggle simulation"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Scenario" htmlFor="scenario">
                      <Select id="scenario" value={scenario} onChange={(event) => setScenario(event.target.value as SimulationScenario)}>
                        {applicableCatalog.map((item) => (
                          <option key={item.key} value={item.key}>
                            {item.label}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Note (optional)" htmlFor="scenarioNote">
                      <Input
                        id="scenarioNote"
                        placeholder="Reason for change"
                        value={scenarioNote}
                        onChange={(event) => setScenarioNote(event.target.value)}
                      />
                    </Field>
                  </div>
                  <div className="rounded-lg bg-ink-50 px-3 py-2 text-xs text-slate-600">
                    {applicableCatalog.find((item) => item.key === scenario)?.description ?? "Select a scenario to apply."}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={() => applyScenario.mutate()} isLoading={applyScenario.isPending} leftIcon={<Play className="h-4 w-4" />}>
                      Apply scenario
                    </Button>
                    <Button variant="secondary" onClick={() => tick.mutate()} isLoading={tick.isPending} leftIcon={<Activity className="h-4 w-4" />}>
                      Generate readings
                    </Button>
                  </div>
                </div>
              )}
            </SectionCard>

            <SectionCard title="Scenario history" description="Recent simulation changes for this site">
              {simulationHistory.isPending ? (
                <Skeleton className="h-24 w-full" />
              ) : (simulationHistory.data ?? []).length === 0 ? (
                <p className="text-xs text-slate-400">No scenario changes recorded.</p>
              ) : (
                <div className="space-y-2">
                  {(simulationHistory.data ?? []).map((entry) => (
                    <div key={entry._id} className="flex items-start justify-between gap-3 rounded-lg border border-ink-100 px-3 py-2">
                      <div>
                        <p className="text-xs font-medium text-ink-800">{titleCase(entry.scenario)}</p>
                        <p className="text-[11px] text-slate-400">
                          {formatDateTime(entry.startedAt)}
                          {entry.startedBy?.name ? ` · ${entry.startedBy.name}` : ""}
                          {entry.note ? ` · ${entry.note}` : ""}
                        </p>
                      </div>
                      <Badge tone={entry.active ? "success" : "neutral"}>{entry.active ? "Active" : "Ended"}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </div>

          <SectionCard title="Simulation catalog" description="Available fault scenarios">
            <div className="space-y-2">
              {(catalog.data ?? []).map((item) => (
                <div key={item.key} className="rounded-lg border border-ink-100 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-ink-800">{item.label}</p>
                    <Badge tone={item.appliesTo.includes(installation.type) ? "brand" : "neutral"}>
                      {item.appliesTo.includes(installation.type) ? "Applicable" : "N/A"}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400">{item.description}</p>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      ) : null}

      <Modal
        open={raiseOpen}
        onClose={() => setRaiseOpen(false)}
        title="Raise maintenance request"
        description={`Create a work order for ${installation.name}.`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRaiseOpen(false)} disabled={createRequest.isPending}>
              Cancel
            </Button>
            <Button
              onClick={() => createRequest.mutate()}
              isLoading={createRequest.isPending}
              disabled={requestTitle.trim().length < 3}
            >
              Create request
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Title" htmlFor="requestTitle" required>
            <Input
              id="requestTitle"
              placeholder="e.g. Inspect compressor oil level"
              value={requestTitle}
              onChange={(event) => setRequestTitle(event.target.value)}
            />
          </Field>
          <Field label="Description" htmlFor="requestDescription">
            <Textarea
              id="requestDescription"
              placeholder="Describe the issue and any safety considerations."
              value={requestDescription}
              onChange={(event) => setRequestDescription(event.target.value)}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Priority" htmlFor="requestPriority">
              <Select id="requestPriority" value={requestPriority} onChange={(event) => setRequestPriority(event.target.value)}>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </Select>
            </Field>
            <Field label="Due date" htmlFor="requestDue">
              <Input id="requestDue" type="date" value={requestDue} onChange={(event) => setRequestDue(event.target.value)} />
            </Field>
          </div>
          {requestError ? <p className="text-xs font-medium text-rose-600">{requestError}</p> : null}
        </div>
      </Modal>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-right font-medium text-ink-800">{value}</dd>
    </div>
  );
}
