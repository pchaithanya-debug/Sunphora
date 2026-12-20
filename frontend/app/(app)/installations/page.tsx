"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Building2, Plus, Search, X } from "lucide-react";
import { api } from "@/lib/api";
import { qk } from "@/lib/query-keys";
import { useAuth } from "@/lib/auth";
import { decimal, formatDate, titleCase } from "@/lib/format";
import { healthCategoryFromScore } from "@/lib/labels";
import { refName } from "@/lib/utils";
import type { Installation, OperationalStatus } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/misc";
import { Pagination } from "@/components/pagination";
import { ErrorPanel, PageLoader } from "@/components/query-state";
import { HealthBadge, OperationalBadge } from "@/components/status-badge";

const STATUSES: OperationalStatus[] = ["OPERATIONAL", "WARNING", "CRITICAL", "OFFLINE", "INACTIVE"];

export default function InstallationsPage() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const deferredSearch = useDeferredValue(search);

  const filters = useMemo(
    () => ({ page, limit: 10, search: deferredSearch || undefined, type: type || undefined, status: status || undefined }),
    [page, deferredSearch, type, status],
  );

  const list = useQuery({
    queryKey: qk.installations(filters),
    queryFn: () => api.getWithMeta<Installation[]>("/installations", filters),
  });

  const canCreate = user && ["SUPER_ADMIN", "OWNER"].includes(user.role);
  const items = list.data?.data ?? [];
  const hasFilters = Boolean(search || type || status);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Installations"
        description="Solar cold storage and water pump assets under your management."
        actions={
          canCreate ? (
            <Link href="/installations/new">
              <Button leftIcon={<Plus className="h-4 w-4" />}>New installation</Button>
            </Link>
          ) : null
        }
      />

      <div className="flex flex-col gap-3 rounded-xl border border-ink-200 bg-surface p-3 shadow-card lg:flex-row lg:items-end">
        <Field label="Search" className="w-full lg:max-w-xs" htmlFor="search">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="search"
              className="pl-9"
              placeholder="Name, code, village or district"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </div>
        </Field>
        <Field label="Type" className="w-full lg:w-44" htmlFor="type">
          <Select
            id="type"
            value={type}
            onChange={(event) => {
              setType(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All types</option>
            <option value="COLD_STORAGE">Cold storage</option>
            <option value="WATER_PUMP">Water pump</option>
          </Select>
        </Field>
        <Field label="Status" className="w-full lg:w-44" htmlFor="status">
          <Select
            id="status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {titleCase(value)}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex items-center gap-2 lg:ml-auto">
          {hasFilters ? (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<X className="h-3.5 w-3.5" />}
              onClick={() => {
                setSearch("");
                setType("");
                setStatus("");
                setPage(1);
              }}
            >
              Clear
            </Button>
          ) : null}
        </div>
      </div>

      {list.isPending ? (
        <PageLoader rows={3} />
      ) : list.isError ? (
        <ErrorPanel error={list.error} onRetry={() => list.refetch()} />
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-ink-200 bg-surface shadow-card">
          <EmptyState
            icon={<Building2 className="h-5 w-5" />}
            title="No installations found"
            description={hasFilters ? "Try adjusting your filters." : "Register your first installation to start monitoring."}
            action={
              canCreate ? (
                <Link href="/installations/new">
                  <Button size="sm" leftIcon={<Plus className="h-4 w-4" />}>
                    New installation
                  </Button>
                </Link>
              ) : null
            }
          />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="overflow-hidden rounded-xl border border-ink-200 bg-surface shadow-card">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-ink-50/70">
                  <tr className="text-left text-[10px] uppercase tracking-wide text-slate-500">
                    <th className="px-4 py-2.5 font-semibold">Site</th>
                    <th className="px-4 py-2.5 font-semibold">Type</th>
                    <th className="px-4 py-2.5 font-semibold">Location</th>
                    <th className="px-4 py-2.5 font-semibold">Owner / farmer</th>
                    <th className="px-4 py-2.5 font-semibold">Status</th>
                    <th className="px-4 py-2.5 font-semibold">Capacity</th>
                    <th className="px-4 py-2.5 font-semibold">Health</th>
                    <th className="px-4 py-2.5 font-semibold">Installed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {items.map((item) => (
                    <tr key={item.id} className="transition-colors hover:bg-ink-50/60">
                      <td className="px-4 py-3">
                        <Link href={`/installations/${item.id}`} className="block">
                          <span className="block font-medium text-ink-900 hover:text-brand-700">{item.name}</span>
                          <span className="block text-[11px] text-slate-400">{item.code}</span>
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={item.type === "COLD_STORAGE" ? "info" : "brand"}>
                          {item.type === "COLD_STORAGE" ? "Cold storage" : "Water pump"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {[item.location.village, item.location.district, item.location.state].filter(Boolean).join(", ") || "—"}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className="block text-ink-700">{refName(item.owner) || "—"}</span>
                        <span className="block text-slate-400">{item.farmer ? refName(item.farmer) : "No farmer"}</span>
                      </td>
                      <td className="px-4 py-3">
                        <OperationalBadge status={item.operationalStatus} />
                      </td>
                      <td className="px-4 py-3 text-ink-700">
                        {item.capacityKwp ? `${decimal(item.capacityKwp, 1)} kWp` : "—"}
                      </td>
                      <td className="px-4 py-3">
                        {item.lastHealthScore === null || item.lastHealthScore === undefined ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          <HealthBadge category={healthCategoryFromScore(item.lastHealthScore)} />
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">{formatDate(item.installedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <Pagination meta={list.data?.meta} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}
