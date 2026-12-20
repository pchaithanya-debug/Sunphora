"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Banknote,
  CircleDollarSign,
  Landmark,
  Plus,
  Search,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { api, isApiError } from "@/lib/api";
import { qk } from "@/lib/query-keys";
import { useAuth } from "@/lib/auth";
import { formatDate, inr, titleCase, toPaise } from "@/lib/format";
import { FREQUENCY_LABELS, PAYMENT_METHOD_LABELS } from "@/lib/labels";
import { refName } from "@/lib/utils";
import type {
  DashboardData,
  FinancingPlan,
  Installation,
  LoanApplication,
  LoanStatus,
  Payment,
  PaymentFrequency,
  Subsidy,
} from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { ErrorPanel, SectionCard } from "@/components/query-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { Modal } from "@/components/ui/modal";
import { StatCard } from "@/components/ui/stat-card";
import { Tabs } from "@/components/ui/tabs";
import { Pagination } from "@/components/pagination";
import { LoanStatusBadge, SubsidyBadge } from "@/components/status-badge";

const LOAN_STATUSES: LoanStatus[] = ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED", "DRAFT"];
const FREQUENCIES: PaymentFrequency[] = ["MONTHLY", "QUARTERLY"];
const FINANCE_ROLES = ["SUPER_ADMIN", "FINANCE"];

function planOf(loan: LoanApplication): FinancingPlan | null {
  return typeof loan.plan === "string" ? null : loan.plan;
}

function loanIdOf(value: string | { id?: string; _id?: string } | null | undefined): string | null {
  if (!value) return null;
  if (typeof value === "string") return value;
  return value.id ?? value._id ?? null;
}

export default function FinancingPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("loans");
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [paymentPage, setPaymentPage] = useState(1);

  const role = user?.role ?? null;
  const canApply = role === "FARMER";
  const canReview = role ? FINANCE_ROLES.includes(role) : false;

  const deletePlan = useMutation({
    mutationFn: (id: string) => api.del(`/financing/plans/${id}`),
    onSuccess: () => {
      toast.success("Plan removed");
      queryClient.invalidateQueries({ queryKey: qk.plans });
    },
    onError: (error: Error) => toast.error(error.message),
  });
  const canViewPayments = Boolean(role && role !== "TECHNICIAN");
  const canViewSubsidies = Boolean(role && ["SUPER_ADMIN", "FINANCE", "FARMER"].includes(role));

  const loanFilters = useMemo(
    () => ({ page, limit: 10, status: status || undefined, search: deferredSearch || undefined }),
    [page, status, deferredSearch],
  );

  const loans = useQuery({
    queryKey: qk.loans(loanFilters),
    queryFn: () => api.getWithMeta<LoanApplication[]>("/financing/loans", loanFilters),
  });

  const plans = useQuery({
    queryKey: qk.plans,
    queryFn: () => api.get<FinancingPlan[]>("/financing/plans"),
  });

  const summary = useQuery({
    queryKey: qk.dashboard,
    queryFn: () => api.get<DashboardData>("/analytics/dashboard"),
    enabled: Boolean(role && role !== "TECHNICIAN"),
  });

  const paymentFilters = useMemo(() => ({ page: paymentPage, limit: 15 }), [paymentPage]);
  const payments = useQuery({
    queryKey: qk.payments(paymentFilters),
    queryFn: () => api.getWithMeta<Payment[]>("/financing/payments", paymentFilters),
    enabled: tab === "payments" && canViewPayments,
  });

  const subsidies = useQuery({
    queryKey: qk.subsidies,
    queryFn: () => api.get<Subsidy[]>("/financing/subsidies"),
    enabled: tab === "subsidies" && canViewSubsidies,
  });

  const installations = useQuery({
    queryKey: qk.installations({ financing: true, limit: 100 }),
    queryFn: () => api.getWithMeta<Installation[]>("/installations", { limit: 100, active: true }),
    enabled: canApply,
  });

  const finance = summary.data?.finance ?? null;
  const items = loans.data?.data ?? [];

  const [applyOpen, setApplyOpen] = useState(false);
  const [applyPlanId, setApplyPlanId] = useState("");
  const [applyInstallationId, setApplyInstallationId] = useState("");
  const [equipmentCost, setEquipmentCost] = useState("");
  const [requestedAmount, setRequestedAmount] = useState("");
  const [downPayment, setDownPayment] = useState("");
  const [purpose, setPurpose] = useState("");
  const [applyError, setApplyError] = useState<string | null>(null);

  const resetApply = () => {
    setApplyPlanId("");
    setApplyInstallationId("");
    setEquipmentCost("");
    setRequestedAmount("");
    setDownPayment("");
    setPurpose("");
    setApplyError(null);
  };

  const openApply = (planId = "") => {
    resetApply();
    setApplyPlanId(planId);
    setApplyOpen(true);
  };

  const applyLoan = useMutation({
    mutationFn: () =>
      api.post<LoanApplication>("/financing/loans", {
        installationId: applyInstallationId,
        planId: applyPlanId,
        equipmentCostPaise: toPaise(equipmentCost),
        requestedAmountPaise: toPaise(requestedAmount),
        downPaymentPaise: toPaise(downPayment),
        purpose: purpose.trim() || undefined,
      }),
    onSuccess: (result) => {
      toast.success(`Application ${result.code} submitted`);
      setApplyOpen(false);
      resetApply();
      queryClient.invalidateQueries({ queryKey: qk.loansAll });
      queryClient.invalidateQueries({ queryKey: qk.dashboard });
      queryClient.invalidateQueries({ queryKey: qk.notificationsAll });
      queryClient.invalidateQueries({ queryKey: qk.unread });
      setPage(1);
    },
    onError: (error: Error) => {
      const detail =
        isApiError(error) && Array.isArray(error.details)
          ? (error.details as Array<{ path?: string; message?: string }>)
              .map((item) => (item.path ? `${item.path}: ${item.message}` : item.message))
              .filter(Boolean)
              .join("; ")
          : null;
      setApplyError(detail || error.message);
    },
  });

  const [planOpen, setPlanOpen] = useState(false);
  const [planName, setPlanName] = useState("");
  const [planDescription, setPlanDescription] = useState("");
  const [planInterest, setPlanInterest] = useState("9");
  const [planTenure, setPlanTenure] = useState("36");
  const [planFrequency, setPlanFrequency] = useState<PaymentFrequency>("MONTHLY");
  const [planSubsidy, setPlanSubsidy] = useState("30");
  const [planMin, setPlanMin] = useState("50000");
  const [planMax, setPlanMax] = useState("500000");
  const [planDown, setPlanDown] = useState("10");
  const [planFee, setPlanFee] = useState("1");
  const [planError, setPlanError] = useState<string | null>(null);

  const createPlan = useMutation({
    mutationFn: () =>
      api.post<FinancingPlan>("/financing/plans", {
        name: planName.trim(),
        description: planDescription.trim() || undefined,
        annualInterestRate: Number(planInterest),
        tenureMonths: Number(planTenure),
        frequency: planFrequency,
        subsidyPercent: Number(planSubsidy),
        minAmountPaise: toPaise(planMin),
        maxAmountPaise: toPaise(planMax),
        minDownPaymentPercent: Number(planDown),
        processingFeePercent: Number(planFee),
        active: true,
      }),
    onSuccess: () => {
      toast.success("Financing plan created");
      setPlanOpen(false);
      setPlanName("");
      setPlanDescription("");
      setPlanError(null);
      queryClient.invalidateQueries({ queryKey: qk.plans });
    },
    onError: (error: Error) => setPlanError(error.message),
  });

  const tabs = useMemo(
    () => [
      { value: "loans", label: "Applications", count: loans.data?.meta?.total },
      { value: "plans", label: "Plans", count: plans.data?.length },
      ...(canViewPayments ? [{ value: "payments", label: "Payments" }] : []),
      ...(canViewSubsidies ? [{ value: "subsidies", label: "Subsidies" }] : []),
    ],
    [loans.data?.meta?.total, plans.data?.length, canViewPayments, canViewSubsidies],
  );

  const hasFilters = Boolean(search || status);
  const applyPlan = (plans.data ?? []).find((plan) => plan.id === applyPlanId) ?? null;
  const equipmentCostPaise = toPaise(equipmentCost);
  const requestedAmountPaise = toPaise(requestedAmount);
  const downPaymentPaise = toPaise(downPayment);
  const minDownPaymentPaise = applyPlan ? Math.ceil((equipmentCostPaise * applyPlan.minDownPaymentPercent) / 100) : 0;
  const applyValidationError = !applyPlanId
    ? "Select a financing plan."
    : !applyInstallationId
      ? "Select an installation."
      : equipmentCostPaise < 100
        ? "Enter a valid equipment cost."
        : requestedAmountPaise < 100
          ? "Enter a valid requested amount."
          : applyPlan && requestedAmountPaise < applyPlan.minAmountPaise
            ? `Requested amount must be at least ${inr(applyPlan.minAmountPaise)}.`
            : applyPlan && requestedAmountPaise > applyPlan.maxAmountPaise
              ? `Requested amount cannot exceed ${inr(applyPlan.maxAmountPaise)} for this plan.`
              : requestedAmountPaise > equipmentCostPaise
                ? "Requested amount cannot exceed equipment cost."
                : downPaymentPaise < minDownPaymentPaise
                  ? `Down payment must be at least ${inr(minDownPaymentPaise)} (${applyPlan?.minDownPaymentPercent ?? 0}% of equipment cost).`
                  : null;
  const applyValid = !applyValidationError;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Financing"
        description="Solar equipment loans, subsidies and repayment tracking for your installations."
        meta={<span className="text-[11px] text-slate-400">{loans.data?.meta?.total ?? 0} applications</span>}
        actions={
          canApply ? (
            <Button onClick={() => openApply()} leftIcon={<Plus className="h-4 w-4" />}>
              Apply for financing
            </Button>
          ) : canReview ? (
            <Button onClick={() => setPlanOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
              New plan
            </Button>
          ) : null
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Approved financing"
          value={summary.isPending ? "â€”" : inr(finance?.approvedTotalPaise)}
          hint={finance ? `${finance.loans.approved} approved loans` : "No financing data"}
          icon={<Landmark className="h-4 w-4" />}
        />
        <StatCard
          label="Outstanding"
          value={summary.isPending ? "â€”" : inr(finance?.outstandingPaise)}
          hint={finance ? `${finance.loans.total} total applications` : undefined}
          accent="sky"
          icon={<Wallet className="h-4 w-4" />}
        />
        <StatCard
          label="Collected this month"
          value={summary.isPending ? "â€”" : inr(finance?.collectionsThisMonthPaise)}
          hint={finance ? `${finance.paymentsThisMonth} payments` : undefined}
          accent="brand"
          icon={<Banknote className="h-4 w-4" />}
        />
        <StatCard
          label="Overdue instalments"
          value={summary.isPending ? "â€”" : finance?.overdueInstalments ?? 0}
          hint={finance ? inr(finance.overduePaise) + " overdue" : undefined}
          accent="rose"
          icon={<CircleDollarSign className="h-4 w-4" />}
        />
        <StatCard
          label="Subsidies applied"
          value={summary.isPending ? "â€”" : inr(finance?.subsidyPaise)}
          hint={finance ? `${finance.subsidyCount} subsidies` : undefined}
          accent="amber"
          icon={<CircleDollarSign className="h-4 w-4" />}
        />
      </div>

      <Tabs tabs={tabs} value={tab} onChange={setTab} className="w-fit" />

      {tab === "loans" ? (
        <SectionCard title="Loan applications" description="Most recent first">
          <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field label="Search" className="w-full sm:max-w-xs" htmlFor="financingSearch">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  id="financingSearch"
                  className="pl-9"
                  placeholder="Application code or purpose"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                />
              </div>
            </Field>
            <Field label="Status" className="w-full sm:w-48" htmlFor="financingStatus">
              <Select
                id="financingStatus"
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">All statuses</option>
                {LOAN_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {titleCase(value)}
                  </option>
                ))}
              </Select>
            </Field>
            {hasFilters ? (
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<X className="h-3.5 w-3.5" />}
                onClick={() => {
                  setSearch("");
                  setStatus("");
                  setPage(1);
                }}
              >
                Clear
              </Button>
            ) : null}
          </div>

          {loans.isPending ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-14 w-full" />
              ))}
            </div>
          ) : loans.isError ? (
            <ErrorPanel error={loans.error} onRetry={() => loans.refetch()} />
          ) : items.length === 0 ? (
            <EmptyState
              icon={<Wallet className="h-5 w-5" />}
              title="No loan applications"
              description={
                hasFilters
                  ? "No applications match these filters."
                  : canApply
                    ? "Apply for financing against one of your installations."
                    : "Applications will appear here once farmers apply."
              }
              action={
                canApply && !hasFilters ? (
                  <Button size="sm" onClick={() => openApply()} leftIcon={<Plus className="h-3.5 w-3.5" />}>
                    Apply for financing
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-sm">
                <thead>
                  <tr className="border-b border-ink-100 text-left text-[10px] uppercase tracking-wide text-slate-500">
                    <th className="px-3 py-2 font-semibold">Application</th>
                    <th className="px-3 py-2 font-semibold">Farmer</th>
                    <th className="px-3 py-2 font-semibold">Installation</th>
                    <th className="px-3 py-2 font-semibold">Requested</th>
                    <th className="px-3 py-2 font-semibold">Financed</th>
                    <th className="px-3 py-2 font-semibold">Status</th>
                    <th className="px-3 py-2 font-semibold">Applied</th>
                    <th className="w-10 px-3 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {items.map((loan) => {
                    const plan = planOf(loan);
                    return (
                      <tr key={loan.id} className="group transition-colors hover:bg-brand-50/30">
                        <td className="px-3 py-2.5">
                          <Link href={`/financing/${loan.id}`} className="block">
                            <span className="block text-xs font-semibold text-ink-900 group-hover:text-brand-800">
                              {loan.code}
                            </span>
                            <span className="line-clamp-1 text-[11px] text-slate-400">
                              {loan.purpose || plan?.name || "Solar equipment financing"}
                            </span>
                          </Link>
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">{refName(loan.farmer) ?? "â€”"}</td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">
                          {refName(loan.installation) ?? "â€”"}
                        </td>
                        <td className="px-3 py-2.5 text-xs font-medium text-ink-800">{inr(loan.requestedAmountPaise)}</td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">
                          {loan.approvedAmountPaise ? inr(loan.approvedAmountPaise) : "â€”"}
                        </td>
                        <td className="px-3 py-2.5">
                          <LoanStatusBadge status={loan.status} />
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-400">{formatDate(loan.appliedAt)}</td>
                        <td className="px-3 py-2.5 text-right">
                          <Link
                            href={`/financing/${loan.id}`}
                            className="inline-flex items-center text-brand-600 opacity-0 transition-opacity group-hover:opacity-100"
                            aria-label={`Open ${loan.code}`}
                          >
                            <ArrowRight className="h-4 w-4" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <div className="mt-3">
            <Pagination meta={loans.data?.meta} onPageChange={setPage} />
          </div>
        </SectionCard>
      ) : null}

      {tab === "plans" ? (
        <SectionCard
          title="Financing plans"
          description="Interest, tenure and subsidy terms available for solar equipment."
          action={
            canReview ? (
              <Button size="sm" variant="secondary" onClick={() => setPlanOpen(true)} leftIcon={<Plus className="h-3.5 w-3.5" />}>
                New plan
              </Button>
            ) : undefined
          }
        >
          {plans.isPending ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-56 w-full" />
              ))}
            </div>
          ) : plans.isError ? (
            <ErrorPanel error={plans.error} onRetry={() => plans.refetch()} />
          ) : (plans.data ?? []).length === 0 ? (
            <EmptyState icon={<Landmark className="h-5 w-5" />} title="No financing plans" description="Plans added by finance officers will appear here." />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {(plans.data ?? []).map((plan) => (
                <div key={plan.id} className="flex flex-col rounded-xl border border-ink-200 bg-white p-4 shadow-card">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-ink-900">{plan.name}</h3>
                      <p className="mt-1 text-[11px] text-slate-500">{plan.description || "Solar equipment financing"}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={plan.active ? "success" : "neutral"} dot>
                        {plan.active ? "Active" : "Inactive"}
                      </Badge>
                      {canReview ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Delete ${plan.name}? Plans with existing applications will be deactivated instead.`)) deletePlan.mutate(plan.id);
                          }}
                          className="text-[11px] font-medium text-rose-600 hover:text-rose-700"
                        >
                          Delete
                        </button>
                      ) : null}
                    </div>
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <dt className="text-slate-500">Interest</dt>
                      <dd className="mt-0.5 font-semibold text-ink-900">{plan.annualInterestRate}% p.a.</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Tenure</dt>
                      <dd className="mt-0.5 font-semibold text-ink-900">{plan.tenureMonths} months</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Frequency</dt>
                      <dd className="mt-0.5 font-semibold text-ink-900">{FREQUENCY_LABELS[plan.frequency]}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Subsidy</dt>
                      <dd className="mt-0.5 font-semibold text-emerald-700">{plan.subsidyPercent}%</dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-slate-500">Amount range</dt>
                      <dd className="mt-0.5 font-semibold text-ink-900">
                        {inr(plan.minAmountPaise)} â€“ {inr(plan.maxAmountPaise)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Min. down payment</dt>
                      <dd className="mt-0.5 font-semibold text-ink-900">{plan.minDownPaymentPercent}%</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Processing fee</dt>
                      <dd className="mt-0.5 font-semibold text-ink-900">{plan.processingFeePercent}%</dd>
                    </div>
                  </dl>
                  {canApply && plan.active ? (
                    <Button
                      className="mt-4 w-full"
                      size="sm"
                      variant="secondary"
                      onClick={() => openApply(plan.id)}
                    >
                      Apply with this plan
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      ) : null}

      {tab === "payments" && canViewPayments ? (
        <SectionCard title="Payments" description="Repayment collections recorded by finance officers.">
          {payments.isPending ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-12 w-full" />
              ))}
            </div>
          ) : payments.isError ? (
            <ErrorPanel error={payments.error} onRetry={() => payments.refetch()} />
          ) : (payments.data?.data ?? []).length === 0 ? (
            <EmptyState icon={<Banknote className="h-5 w-5" />} title="No payments recorded" description="Collections against approved loans will appear here." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-ink-100 text-left text-[10px] uppercase tracking-wide text-slate-500">
                    <th className="px-3 py-2 font-semibold">Loan</th>
                    <th className="px-3 py-2 font-semibold">Instalment</th>
                    <th className="px-3 py-2 font-semibold">Amount</th>
                    <th className="px-3 py-2 font-semibold">Method</th>
                    <th className="px-3 py-2 font-semibold">Paid on</th>
                    <th className="px-3 py-2 font-semibold">Recorded by</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {(payments.data?.data ?? []).map((payment) => {
                    const loanRef = typeof payment.loan === "string" ? null : payment.loan;
                    const loanId = loanIdOf(payment.loan);
                    return (
                      <tr key={payment.id}>
                        <td className="px-3 py-2.5 text-xs font-medium">
                          {loanId ? (
                            <Link href={`/financing/${loanId}`} className="text-brand-700 hover:text-brand-800">
                              {loanRef?.code ?? "Loan"}
                            </Link>
                          ) : (
                            <span className="text-slate-600">{loanRef?.code ?? "Loan"}</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">
                          {payment.instalmentNo ? `#${payment.instalmentNo}` : "â€”"}
                        </td>
                        <td className="px-3 py-2.5 text-xs font-semibold text-ink-900">{inr(payment.amountPaise)}</td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">{PAYMENT_METHOD_LABELS[payment.method]}</td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">{formatDate(payment.paidAt)}</td>
                        <td className="px-3 py-2.5 text-xs text-slate-500">
                          {payment.recordedBy ? refName(payment.recordedBy) ?? "â€”" : "â€”"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <div className="mt-3">
            <Pagination meta={payments.data?.meta} onPageChange={setPaymentPage} />
          </div>
        </SectionCard>
      ) : null}

      {tab === "subsidies" && canViewSubsidies ? (
        <SectionCard title="Subsidies" description="Government subsidy amounts applied to approved loans.">
          {subsidies.isPending ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-12 w-full" />
              ))}
            </div>
          ) : subsidies.isError ? (
            <ErrorPanel error={subsidies.error} onRetry={() => subsidies.refetch()} />
          ) : (subsidies.data ?? []).length === 0 ? (
            <EmptyState icon={<CircleDollarSign className="h-5 w-5" />} title="No subsidies" description="Subsidy records are generated when loans are approved." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-ink-100 text-left text-[10px] uppercase tracking-wide text-slate-500">
                    <th className="px-3 py-2 font-semibold">Loan</th>
                    <th className="px-3 py-2 font-semibold">Farmer</th>
                    <th className="px-3 py-2 font-semibold">Subsidy</th>
                    <th className="px-3 py-2 font-semibold">Amount</th>
                    <th className="px-3 py-2 font-semibold">Status</th>
                    <th className="px-3 py-2 font-semibold">Approved</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {(subsidies.data ?? []).map((subsidy) => {
                    const loanRef = typeof subsidy.loan === "string" ? null : subsidy.loan;
                    const loanId = loanIdOf(subsidy.loan);
                    return (
                      <tr key={subsidy.id}>
                        <td className="px-3 py-2.5 text-xs font-medium">
                          {loanId ? (
                            <Link href={`/financing/${loanId}`} className="text-brand-700 hover:text-brand-800">
                              {loanRef?.code ?? "Loan"}
                            </Link>
                          ) : (
                            <span className="text-slate-600">{loanRef?.code ?? "Loan"}</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">{refName(subsidy.farmer) ?? "â€”"}</td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">{subsidy.percent}%</td>
                        <td className="px-3 py-2.5 text-xs font-semibold text-ink-900">{inr(subsidy.amountPaise)}</td>
                        <td className="px-3 py-2.5">
                          <SubsidyBadge status={subsidy.status} />
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-500">
                          {subsidy.approvedAt ? formatDate(subsidy.approvedAt) : "â€”"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      ) : null}

      <Modal
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title="Apply for financing"
        description="Finance solar equipment against one of your installations."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setApplyOpen(false)} disabled={applyLoan.isPending}>
              Cancel
            </Button>
            <Button onClick={() => applyLoan.mutate()} isLoading={applyLoan.isPending} disabled={!applyValid}>
              Submit application
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Financing plan" htmlFor="applyPlan" required>
            <Select id="applyPlan" value={applyPlanId} onChange={(event) => setApplyPlanId(event.target.value)}>
              <option value="">Select a plan</option>
              {(plans.data ?? [])
                .filter((plan) => plan.active)
                .map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name} Â· {plan.annualInterestRate}% Â· {plan.tenureMonths} mo Â· {plan.subsidyPercent}% subsidy
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Installation" htmlFor="applyInstallation" required>
            <Select
              id="applyInstallation"
              value={applyInstallationId}
              onChange={(event) => setApplyInstallationId(event.target.value)}
            >
              <option value="">Select an installation</option>
              {(installations.data?.data ?? []).map((installation) => (
                <option key={installation.id} value={installation.id}>
                  {installation.name} Â· {installation.code}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Equipment cost (â‚¹)"
              htmlFor="applyCost"
              required
              hint={applyPlan ? `Plan limit ${inr(applyPlan.minAmountPaise)} - ${inr(applyPlan.maxAmountPaise)} · min down payment ${applyPlan.minDownPaymentPercent}%` : undefined}
            >
              <Input
                id="applyCost"
                type="number"
                min="1"
                inputMode="numeric"
                placeholder="e.g. 450000"
                value={equipmentCost}
                onChange={(event) => setEquipmentCost(event.target.value)}
              />
            </Field>
            <Field label="Requested amount (â‚¹)" htmlFor="applyAmount" required>
              <Input
                id="applyAmount"
                type="number"
                min="1"
                inputMode="numeric"
                placeholder="e.g. 350000"
                value={requestedAmount}
                onChange={(event) => setRequestedAmount(event.target.value)}
              />
            </Field>
            <Field
              label="Down payment (â‚¹)"
              htmlFor="applyDown"
              hint={applyPlan ? `Minimum ${applyPlan.minDownPaymentPercent}% of equipment cost` : undefined}
            >
              <Input
                id="applyDown"
                type="number"
                min="0"
                inputMode="numeric"
                placeholder="e.g. 50000"
                value={downPayment}
                onChange={(event) => setDownPayment(event.target.value)}
              />
            </Field>
            <Field label="Tenure" htmlFor="applyTenure" hint="Set by the selected financing plan.">
              <Input
                id="applyTenure"
                readOnly
                value={
                  applyPlan
                    ? `${FREQUENCY_LABELS[applyPlan.frequency]} Â· ${applyPlan.tenureMonths} instalments`
                    : "Select a plan"
                }
                className="bg-ink-50"
              />
            </Field>
          </div>
          <Field label="Purpose" htmlFor="applyPurpose" hint="Optional note for the review team.">
            <Textarea
              id="applyPurpose"
              placeholder="e.g. 20 kW solar pump and cold-room compressor upgrade"
              value={purpose}
              onChange={(event) => setPurpose(event.target.value)}
            />
          </Field>
          {applyError ? <p className="text-xs font-medium text-rose-600">{applyError}</p> : applyValidationError ? <p className="text-xs font-medium text-amber-700">{applyValidationError}</p> : null}
        </div>
      </Modal>

      <Modal
        open={planOpen}
        onClose={() => setPlanOpen(false)}
        title="New financing plan"
        description="Define the interest, tenure and subsidy structure."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPlanOpen(false)} disabled={createPlan.isPending}>
              Cancel
            </Button>
            <Button
              onClick={() => createPlan.mutate()}
              isLoading={createPlan.isPending}
              disabled={planName.trim().length < 2 || toPaise(planMax) <= 0}
            >
              Create plan
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Plan name" htmlFor="planName" required>
            <Input
              id="planName"
              placeholder="e.g. PM-KUSUM solar pump loan"
              value={planName}
              onChange={(event) => setPlanName(event.target.value)}
            />
          </Field>
          <Field label="Description" htmlFor="planDescription">
            <Textarea
              id="planDescription"
              placeholder="Eligibility, covered equipment and any special terms."
              value={planDescription}
              onChange={(event) => setPlanDescription(event.target.value)}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Interest rate (% p.a.)" htmlFor="planInterest" required>
              <Input
                id="planInterest"
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={planInterest}
                onChange={(event) => setPlanInterest(event.target.value)}
              />
            </Field>
            <Field label="Tenure (months)" htmlFor="planTenure" required>
              <Input
                id="planTenure"
                type="number"
                min="1"
                max="360"
                value={planTenure}
                onChange={(event) => setPlanTenure(event.target.value)}
              />
            </Field>
            <Field label="Frequency" htmlFor="planFrequency">
              <Select
                id="planFrequency"
                value={planFrequency}
                onChange={(event) => setPlanFrequency(event.target.value as PaymentFrequency)}
              >
                {FREQUENCIES.map((value) => (
                  <option key={value} value={value}>
                    {FREQUENCY_LABELS[value]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Subsidy (%)" htmlFor="planSubsidy">
              <Input
                id="planSubsidy"
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={planSubsidy}
                onChange={(event) => setPlanSubsidy(event.target.value)}
              />
            </Field>
            <Field label="Min. down payment (%)" htmlFor="planDown">
              <Input
                id="planDown"
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={planDown}
                onChange={(event) => setPlanDown(event.target.value)}
              />
            </Field>
            <Field label="Processing fee (%)" htmlFor="planFee">
              <Input
                id="planFee"
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={planFee}
                onChange={(event) => setPlanFee(event.target.value)}
              />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Minimum amount (â‚¹)" htmlFor="planMin">
              <Input
                id="planMin"
                type="number"
                min="0"
                value={planMin}
                onChange={(event) => setPlanMin(event.target.value)}
              />
            </Field>
            <Field label="Maximum amount (â‚¹)" htmlFor="planMax" required>
              <Input
                id="planMax"
                type="number"
                min="1"
                value={planMax}
                onChange={(event) => setPlanMax(event.target.value)}
              />
            </Field>
          </div>
          {planError ? <p className="text-xs font-medium text-rose-600">{planError}</p> : null}
        </div>
      </Modal>
    </div>
  );
}
