"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BatteryCharging,
  Building2,
  Droplets,
  Gauge,
  Plus,
  RefreshCw,
  Sun,
  Users,
  Wrench,
  Zap,
} from "lucide-react";
import { api } from "@/lib/api";
import { qk } from "@/lib/query-keys";
import { bucketLabel, compact, decimal, formatTime, integer, inr, timeAgo, titleCase } from "@/lib/format";
import { healthCategoryFromScore, healthTone } from "@/lib/labels";
import { refName } from "@/lib/utils";
import type { DashboardData } from "@/lib/types";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { SectionCard, PageLoader, ErrorPanel } from "@/components/query-state";
import { StatCard } from "@/components/ui/stat-card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AreaTrend, DonutChart } from "@/components/charts";
import { AlertSeverityBadge, MaintenanceStatusBadge, OperationalBadge, PriorityBadge } from "@/components/status-badge";

const STATUS_COLORS: Record<string, string> = {
  OPERATIONAL: "#059669",
  WARNING: "#f59e0b",
  CRITICAL: "#e11d48",
  OFFLINE: "#64748b",
  INACTIVE: "#94a3b8",
};

export default function DashboardPage() {
  const { user } = useAuth();
  const dashboard = useQuery({
    queryKey: qk.dashboard,
    queryFn: () => api.get<DashboardData>("/analytics/dashboard"),
    refetchInterval: 60_000,
  });

  const data = dashboard.data;

  const usage = useMemo(
    () =>
      (data?.usageToday ?? []).map((row) => ({
        label: bucketLabel(row.bucket, "hour"),
        energyKwh: row.energyKwh ?? 0,
        waterLitres: row.waterLitres ?? 0,
      })),
    [data?.usageToday],
  );

  const statusData = useMemo(
    () =>
      Object.entries(data?.byStatus ?? {})
        .filter(([, value]) => value > 0)
        .map(([key, value]) => ({ name: titleCase(key), value, color: STATUS_COLORS[key] ?? "#94a3b8" })),
    [data?.byStatus],
  );

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  }, []);

  if (dashboard.isPending) {
    return (
      <div className="space-y-5">
        <PageHeader title="Dashboard" description="Fleet-wide performance across your solar infrastructure." />
        <PageLoader rows={4} />
      </div>
    );
  }

  if (dashboard.isError || !data) {
    return (
      <div className="space-y-5">
        <PageHeader title="Dashboard" />
        <ErrorPanel error={dashboard.error} onRetry={() => dashboard.refetch()} />
      </div>
    );
  }

  const { kpis } = data;
  const finance = data.finance;

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${greeting}, ${user?.name.split(" ")[0] ?? "there"}`}
        description="Fleet-wide performance across your solar cold storage and water infrastructure."
        meta={
          <>
            <Badge tone="neutral">Updated {formatTime(data.generatedAt)}</Badge>
            {kpis.overdueMaintenance > 0 ? (
              <Badge tone="danger" dot>
                {kpis.overdueMaintenance} overdue maintenance
              </Badge>
            ) : null}
            {kpis.criticalAlerts > 0 ? (
              <Badge tone="danger" dot>
                {kpis.criticalAlerts} critical alerts
              </Badge>
            ) : null}
          </>
        }
        actions={
          <>
            {user && ["SUPER_ADMIN", "OWNER"].includes(user.role) ? (
              <Link href="/installations/new">
                <Button variant="secondary" leftIcon={<Plus className="h-4 w-4" />}>
                  New installation
                </Button>
              </Link>
            ) : null}
            <Button
              variant="primary"
              onClick={() => dashboard.refetch()}
              isLoading={dashboard.isFetching}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            >
              Refresh
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Installations"
          value={integer(kpis.installations)}
          icon={<Building2 className="h-4 w-4" />}
          hint={`${kpis.activeInstallations} active`}
        />
        <StatCard
          label="Solar output now"
          value={`${decimal(kpis.currentSolarKw, 1)} kW`}
          icon={<Sun className="h-4 w-4" />}
          accent="amber"
          hint={kpis.peakSolarKwToday ? `Peak today ${decimal(kpis.peakSolarKwToday, 1)} kW` : "Live generation"}
        />
        <StatCard
          label="Energy today"
          value={`${decimal(kpis.energyTodayKwh, 1)} kWh`}
          icon={<Zap className="h-4 w-4" />}
          accent="violet"
          hint="Solar generation logged"
        />
        <StatCard
          label="Water pumped today"
          value={`${compact(kpis.waterTodayLitres)} L`}
          icon={<Droplets className="h-4 w-4" />}
          accent="sky"
          hint="Across active pumps"
        />
        <StatCard
          label="Open alerts"
          value={integer(kpis.openAlerts)}
          icon={<AlertTriangle className="h-4 w-4" />}
          accent={kpis.criticalAlerts > 0 ? "rose" : "amber"}
          hint={`${kpis.criticalAlerts} critical · ${data.alertBreakdown.WARNING} warning`}
        />
        <StatCard
          label="Average health"
          value={kpis.avgHealth === null ? "—" : `${kpis.avgHealth}`}
          icon={<Gauge className="h-4 w-4" />}
          accent="brand"
          hint={
            kpis.batteryAvg === null
              ? "No battery telemetry"
              : `Battery avg ${decimal(kpis.batteryAvg, 1)}%`
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Energy production today"
          description="Hourly solar generation across the fleet (kWh)"
        >
          {usage.length > 0 ? (
            <AreaTrend
              data={usage}
              xKey="label"
              series={[{ key: "energyKwh", label: "Energy (kWh)", color: "#059669" }]}
              height={250}
              valueFormatter={(value) => `${decimal(value, 1)}`}
            />
          ) : (
            <div className="flex h-[250px] items-center justify-center text-sm text-slate-400">No readings yet today</div>
          )}
        </SectionCard>

        <SectionCard title="Fleet status" description="Operational state of all installations">
          <DonutChart
            data={statusData}
            centerValue={String(kpis.installations)}
            centerLabel="sites"
            height={210}
            valueFormatter={(value) => String(value)}
          />
          <div className="mt-2 space-y-1.5">
            {statusData.map((item) => (
              <div key={item.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
                  {item.name}
                </span>
                <span className="font-semibold text-ink-900">{item.value}</span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Water delivery today"
          description="Hourly pumped volume (litres)"
        >
          {usage.length > 0 ? (
            <AreaTrend
              data={usage}
              xKey="label"
              series={[{ key: "waterLitres", label: "Water (L)", color: "#0ea5e9" }]}
              height={250}
              valueFormatter={(value) => compact(value)}
            />
          ) : (
            <div className="flex h-[250px] items-center justify-center text-sm text-slate-400">No readings yet today</div>
          )}
        </SectionCard>

        <SectionCard
          title="Maintenance pipeline"
          description="Open work orders by status"
          action={
            <Link href="/maintenance" className="text-xs font-semibold text-brand-700 hover:text-brand-800">
              View all
            </Link>
          }
        >
          <div className="space-y-2.5">
            {(["OPEN", "ASSIGNED", "IN_PROGRESS"] as const).map((status) => (
              <div key={status} className="flex items-center justify-between">
                <MaintenanceStatusBadge status={status} />
                <span className="text-sm font-semibold text-ink-900">{data.maintenanceBreakdown[status] ?? 0}</span>
              </div>
            ))}
            <div className="flex items-center justify-between rounded-lg bg-rose-50 px-3 py-2">
              <span className="text-xs font-medium text-rose-700">Overdue</span>
              <span className="text-sm font-semibold text-rose-700">{kpis.overdueMaintenance}</span>
            </div>
          </div>

          <div className="mt-4 space-y-2 border-t border-ink-100 pt-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Upcoming</p>
            {data.upcomingMaintenance.length === 0 ? (
              <p className="text-xs text-slate-400">Nothing scheduled.</p>
            ) : (
              data.upcomingMaintenance.slice(0, 4).map((request) => (
                <Link
                  key={request.id ?? request._id}
                  href={`/maintenance/${request.id ?? request._id}`}
                  className="block rounded-lg border border-ink-100 px-2.5 py-2 transition-colors hover:border-brand-200 hover:bg-brand-50/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-medium text-ink-800">{request.title}</p>
                    <PriorityBadge priority={request.priority} />
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-slate-400">
                    {refName(request.installation)} · due {request.dueDate ? timeAgo(request.dueDate) : "unscheduled"}
                  </p>
                </Link>
              ))
            )}
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="rounded-xl border border-ink-200 bg-surface shadow-card xl:col-span-2">
          <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-ink-900">Installations</h2>
              <p className="text-xs text-slate-500">Live condition of each site</p>
            </div>
            <Link href="/installations" className="text-xs font-semibold text-brand-700 hover:text-brand-800">
              View all
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-ink-50/70">
                <tr className="text-left text-[10px] uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-2 font-semibold">Site</th>
                  <th className="px-4 py-2 font-semibold">Status</th>
                  <th className="px-4 py-2 font-semibold">Temperature</th>
                  <th className="px-4 py-2 font-semibold">Battery</th>
                  <th className="px-4 py-2 font-semibold">Solar</th>
                  <th className="px-4 py-2 font-semibold">Flow</th>
                  <th className="px-4 py-2 font-semibold">Health</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {data.installations.map((item) => (
                  <tr key={item.id} className="hover:bg-ink-50/60">
                    <td className="px-4 py-2.5">
                      <Link href={`/installations/${item.id}`} className="block">
                        <span className="block font-medium text-ink-900 hover:text-brand-700">{item.name}</span>
                        <span className="block text-[11px] text-slate-400">
                          {item.code} · {titleCase(item.type)}
                        </span>
                      </Link>
                    </td>
                    <td className="px-4 py-2.5">
                      <OperationalBadge status={item.status} />
                    </td>
                    <td className="px-4 py-2.5 text-ink-700">
                      {item.temperature === null || item.temperature === undefined ? "—" : `${decimal(item.temperature, 1)}°C`}
                    </td>
                    <td className="px-4 py-2.5">
                      {item.battery === null || item.battery === undefined ? (
                        "—"
                      ) : (
                        <span className="inline-flex items-center gap-1 text-ink-700">
                          <BatteryCharging className="h-3.5 w-3.5 text-brand-600" />
                          {decimal(item.battery, 0)}%
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-ink-700">
                      {item.solarPowerW === null || item.solarPowerW === undefined
                        ? "—"
                        : `${decimal(item.solarPowerW / 1000, 1)} kW`}
                    </td>
                    <td className="px-4 py-2.5 text-ink-700">
                      {item.flowLpm === null || item.flowLpm === undefined ? "—" : `${decimal(item.flowLpm, 1)} L/min`}
                    </td>
                    <td className="px-4 py-2.5">
                      {item.healthScore === null || item.healthScore === undefined ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <Badge tone={healthTone(healthCategoryFromScore(item.healthScore))}>{item.healthScore}</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data.installations.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-slate-400">No installations available.</p>
            ) : null}
          </div>
        </div>

        <div className="rounded-xl border border-ink-200 bg-surface shadow-card">
          <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-ink-900">Recent alerts</h2>
              <p className="text-xs text-slate-500">Unresolved and newest first</p>
            </div>
            <Link href="/alerts" className="text-xs font-semibold text-brand-700 hover:text-brand-800">
              View all
            </Link>
          </div>
          <div className="divide-y divide-ink-100">
            {data.recentAlerts.length === 0 ? (
              <div className="px-4 py-10 text-center text-sm text-slate-400">No active alerts 🎉</div>
            ) : (
              data.recentAlerts.map((alert) => (
                <Link
                  key={alert.id ?? alert._id}
                  href="/alerts"
                  className="block px-4 py-3 transition-colors hover:bg-ink-50"
                >
                  <div className="flex items-center gap-2">
                    <AlertSeverityBadge severity={alert.severity} />
                    <span className="ml-auto text-[10px] text-slate-400">{timeAgo(alert.firstSeenAt)}</span>
                  </div>
                  <p className="mt-1 line-clamp-1 text-sm font-medium text-ink-900">{alert.title}</p>
                  <p className="line-clamp-1 text-xs text-slate-500">{refName(alert.installation)}</p>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 xl:items-start">
          {finance ? (
            <SectionCard title="Finance snapshot" description="Portfolio lending position">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-ink-50 px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400">Approved</p>
                  <p className="mt-0.5 text-sm font-semibold text-ink-900">{inr(finance.approvedTotalPaise)}</p>
                </div>
                <div className="rounded-lg bg-ink-50 px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400">Outstanding</p>
                  <p className="mt-0.5 text-sm font-semibold text-ink-900">{inr(finance.outstandingPaise)}</p>
                </div>
                <div className="rounded-lg bg-ink-50 px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400">Collected (month)</p>
                  <p className="mt-0.5 text-sm font-semibold text-ink-900">{inr(finance.collectionsThisMonthPaise)}</p>
                </div>
                <div className={`rounded-lg px-3 py-2 ${finance.overdueInstalments > 0 ? "bg-rose-50" : "bg-ink-50"}`}>
                  <p className="text-[10px] uppercase tracking-wide text-slate-400">Overdue</p>
                  <p className={`mt-0.5 text-sm font-semibold ${finance.overdueInstalments > 0 ? "text-rose-700" : "text-ink-900"}`}>
                    {finance.overdueInstalments} instalments
                  </p>
                </div>
              </div>
              <Link
                href="/financing"
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800"
              >
                Open financing <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </SectionCard>
          ) : null}

          {data.users ? (
            <SectionCard title="Team" description="Active platform users by role">
              <div className="space-y-1.5">
                {Object.entries(data.users).map(([role, count]) => (
                  <div key={role} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-slate-600">
                      <Users className="h-3.5 w-3.5 text-slate-400" />
                      {titleCase(role)}
                    </span>
                    <span className="font-semibold text-ink-900">{count}</span>
                  </div>
                ))}
              </div>
              <Link
                href="/users"
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800"
              >
                Manage users <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </SectionCard>
          ) : null}

          <SectionCard title="Quick actions">
            <div className="grid grid-cols-2 gap-2">
              <Link href="/monitoring" className="rounded-lg border border-ink-200 px-3 py-2 text-xs font-medium text-ink-700 transition-colors hover:border-brand-200 hover:bg-brand-50">
                <Activity className="mb-1 h-4 w-4 text-brand-600" /> Live monitoring
              </Link>
              <Link href="/maintenance" className="rounded-lg border border-ink-200 px-3 py-2 text-xs font-medium text-ink-700 transition-colors hover:border-brand-200 hover:bg-brand-50">
                <Wrench className="mb-1 h-4 w-4 text-brand-600" /> Maintenance
              </Link>
              <Link href="/analytics" className="rounded-lg border border-ink-200 px-3 py-2 text-xs font-medium text-ink-700 transition-colors hover:border-brand-200 hover:bg-brand-50">
                <Gauge className="mb-1 h-4 w-4 text-brand-600" /> Analytics
              </Link>
              <Link href="/reports" className="rounded-lg border border-ink-200 px-3 py-2 text-xs font-medium text-ink-700 transition-colors hover:border-brand-200 hover:bg-brand-50">
                <ArrowUpRight className="mb-1 h-4 w-4 text-brand-600" /> Reports
              </Link>
            </div>
        </SectionCard>
      </div>
    </div>
  );
}
