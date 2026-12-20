"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Activity, BatteryCharging, Droplets, Radio, Search, Sun, Thermometer, Wind } from "lucide-react";
import { api } from "@/lib/api";
import { qk } from "@/lib/query-keys";
import { decimal, timeAgo, titleCase } from "@/lib/format";
import { healthCategoryFromScore, healthTone } from "@/lib/labels";
import type { DashboardData } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { ErrorPanel, PageLoader } from "@/components/query-state";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/misc";
import { AlertSeverityBadge, OperationalBadge } from "@/components/status-badge";

export default function MonitoringPage() {
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");

  const dashboard = useQuery({
    queryKey: qk.dashboard,
    queryFn: () => api.get<DashboardData>("/analytics/dashboard"),
    refetchInterval: 15_000,
    staleTime: 10_000,
  });

  const installations = useMemo(() => dashboard.data?.installations ?? [], [dashboard.data?.installations]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return installations.filter((item) => {
      if (type && item.type !== type) return false;
      if (!term) return true;
      return (
        item.name.toLowerCase().includes(term) ||
        item.code.toLowerCase().includes(term) ||
        (item.location.district ?? "").toLowerCase().includes(term)
      );
    });
  }, [installations, search, type]);

  const kpis = dashboard.data?.kpis;
  const alerts = (dashboard.data?.recentAlerts ?? []).filter((alert) => alert.status !== "RESOLVED").slice(0, 6);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Live monitoring"
        description="Real-time telemetry and health across your solar infrastructure fleet."
        meta={
          <>
            <Badge tone="success" dot>
              <Radio className="h-3 w-3" /> Live
            </Badge>
            {dashboard.data ? <span className="text-[11px] text-slate-400">Updated {timeAgo(dashboard.data.generatedAt)}</span> : null}
          </>
        }
      />

      {dashboard.isPending ? (
        <PageLoader rows={4} />
      ) : dashboard.isError ? (
        <ErrorPanel error={dashboard.error} onRetry={() => dashboard.refetch()} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <LiveKpi
              icon={<Sun className="h-4 w-4" />}
              tone="text-amber-600 bg-amber-50"
              label="Current solar"
              value={`${decimal(kpis?.currentSolarKw ?? 0, 1)} kW`}
              hint={`${decimal(kpis?.energyTodayKwh ?? 0, 1)} kWh today`}
            />
            <LiveKpi
              icon={<BatteryCharging className="h-4 w-4" />}
              tone="text-emerald-600 bg-emerald-50"
              label="Fleet battery"
              value={kpis?.batteryAvg === null || kpis?.batteryAvg === undefined ? "—" : `${decimal(kpis.batteryAvg, 1)}%`}
              hint={`${kpis?.activeInstallations ?? 0} active sites`}
            />
            <LiveKpi
              icon={<Droplets className="h-4 w-4" />}
              tone="text-sky-600 bg-sky-50"
              label="Water today"
              value={`${decimal((kpis?.waterTodayLitres ?? 0) / 1000, 1)} kL`}
              hint={`${kpis?.installations ?? 0} installations`}
            />
            <LiveKpi
              icon={<Activity className="h-4 w-4" />}
              tone="text-rose-600 bg-rose-50"
              label="Open alerts"
              value={String(kpis?.openAlerts ?? 0)}
              hint={`${kpis?.criticalAlerts ?? 0} critical`}
            />
          </div>

          <div className="flex flex-col gap-3 rounded-xl border border-ink-200 bg-surface p-3 shadow-card sm:flex-row sm:items-end">
            <Field label="Search" className="w-full sm:max-w-xs" htmlFor="monitorSearch">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  id="monitorSearch"
                  className="pl-9"
                  placeholder="Name, code or district"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
            </Field>
            <Field label="Type" className="w-full sm:w-48" htmlFor="monitorType">
              <Select id="monitorType" value={type} onChange={(event) => setType(event.target.value)}>
                <option value="">All types</option>
                <option value="COLD_STORAGE">Cold storage</option>
                <option value="WATER_PUMP">Water pump</option>
              </Select>
            </Field>
            <p className="text-[11px] text-slate-400 sm:ml-auto sm:pb-2">
              Showing {filtered.length} of {installations.length} sites · auto-refreshes every 15s
            </p>
          </div>

          <div className="grid gap-4 xl:grid-cols-3">
            <div className="space-y-3 xl:col-span-2">
              {filtered.length === 0 ? (
                <div className="rounded-xl border border-ink-200 bg-surface shadow-card">
                  <EmptyState
                    icon={<Activity className="h-5 w-5" />}
                    title="No sites match this view"
                    description="Try a different search term or installation type."
                  />
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {filtered.map((item) => (
                    <Link
                      key={item.id}
                      href={`/installations/${item.id}`}
                      className="group rounded-xl border border-ink-200 bg-surface p-4 shadow-card transition-all hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-float"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink-900 group-hover:text-brand-800">{item.name}</p>
                          <p className="text-[11px] text-slate-400">
                            {item.code} · {item.location.district ?? item.location.village ?? "—"}
                          </p>
                        </div>
                        <OperationalBadge status={item.status} />
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        {item.type === "COLD_STORAGE" ? (
                          <>
                            <Reading icon={<Thermometer className="h-3.5 w-3.5" />} label="Temperature" value={fmt(item.temperature, "°C")} />
                            <Reading icon={<Wind className="h-3.5 w-3.5" />} label="Battery" value={fmt(item.battery, "%")} />
                            <Reading icon={<Sun className="h-3.5 w-3.5" />} label="Solar" value={fmtKw(item.solarPowerW)} />
                            <Reading
                              icon={<Activity className="h-3.5 w-3.5" />}
                              label="Health"
                              value={item.healthScore === null || item.healthScore === undefined ? "—" : `${item.healthScore}`}
                            />
                          </>
                        ) : (
                          <>
                            <Reading icon={<Droplets className="h-3.5 w-3.5" />} label="Flow" value={fmt(item.flowLpm, " L/min")} />
                            <Reading icon={<Wind className="h-3.5 w-3.5" />} label="Battery" value={fmt(item.battery, "%")} />
                            <Reading icon={<Sun className="h-3.5 w-3.5" />} label="Solar" value={fmtKw(item.solarPowerW)} />
                            <Reading
                              icon={<Activity className="h-3.5 w-3.5" />}
                              label="Health"
                              value={item.healthScore === null || item.healthScore === undefined ? "—" : `${item.healthScore}`}
                            />
                          </>
                        )}
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <Badge tone={healthTone(healthCategoryFromScore(item.healthScore))} dot>
                          {titleCase(healthCategoryFromScore(item.healthScore))}
                        </Badge>
                        {item.activeAlerts > 0 ? (
                          <span className="text-[11px] font-medium text-rose-600">{item.activeAlerts} active alert(s)</span>
                        ) : (
                          <span className="text-[11px] text-slate-400">No active alerts</span>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="overflow-hidden rounded-xl border border-ink-200 bg-surface shadow-card">
                <div className="border-b border-ink-100 px-4 py-3">
                  <h2 className="text-sm font-semibold text-ink-900">Attention queue</h2>
                  <p className="text-xs text-slate-500">Open critical and warning alerts</p>
                </div>
                <div className="divide-y divide-ink-100">
                  {alerts.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-slate-400">No open alerts. Fleet is healthy.</p>
                  ) : (
                    alerts.map((alert) => (
                      <Link
                        key={alert.id ?? alert._id ?? alert.ruleKey}
                        href={alert.installation && typeof alert.installation !== "string" ? `/installations/${alert.installation.id ?? alert.installation._id}` : "/alerts"}
                        className="block px-4 py-3 transition-colors hover:bg-ink-50"
                      >
                        <div className="flex items-center gap-2">
                          <AlertSeverityBadge severity={alert.severity} />
                          <span className="ml-auto text-[10px] text-slate-400">{timeAgo(alert.lastSeenAt)}</span>
                        </div>
                        <p className="mt-1 truncate text-xs font-medium text-ink-800">{alert.title}</p>
                        <p className="truncate text-[11px] text-slate-500">
                          {alert.installation && typeof alert.installation !== "string" ? alert.installation.name : "Installation"}
                        </p>
                      </Link>
                    ))
                  )}
                </div>
                <Link href="/alerts" className="block border-t border-ink-100 px-4 py-2.5 text-center text-xs font-semibold text-brand-700 hover:bg-brand-50">
                  Open alert center
                </Link>
              </div>

            </div>
          </div>
        </>
      )}
    </div>
  );
}

function fmt(value: number | null | undefined, unit: string): string {
  if (value === null || value === undefined) return "—";
  return `${decimal(value, 1)}${unit}`;
}

function fmtKw(watts: number | null | undefined): string {
  if (watts === null || watts === undefined) return "—";
  return `${decimal(watts / 1000, 1)} kW`;
}

function LiveKpi({
  icon,
  tone,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  tone: string;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-xl border border-ink-200 bg-surface p-4 shadow-card">
      <div className="flex items-center gap-2">
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${tone}`}>{icon}</span>
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</p>
      </div>
      <p className="mt-2 text-xl font-semibold text-ink-900">{value}</p>
      <p className="mt-0.5 text-[11px] text-slate-400">{hint}</p>
    </div>
  );
}

function Reading({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-lg bg-ink-50/80 px-2.5 py-2">
      <p className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-slate-400">
        {icon}
        {label}
      </p>
      <p className="mt-0.5 text-sm font-semibold text-ink-800">{value}</p>
    </div>
  );
}
