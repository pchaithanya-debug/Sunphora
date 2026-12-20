"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Banknote,
  CheckCircle2,
  FileText,
  Landmark,
  MapPin,
  User,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { qk } from "@/lib/query-keys";
import { useAuth } from "@/lib/auth";
import { formatDate, formatDateTime, inr, rupees, timeAgo, toPaise } from "@/lib/format";
import { FREQUENCY_LABELS, PAYMENT_METHOD_LABELS } from "@/lib/labels";
import { docId, refId, refName } from "@/lib/utils";
import type {
  FinancingPlan,
  LoanApplication,
  LoanDetail,
  PaymentMethod,
} from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { ErrorPanel, SectionCard } from "@/components/query-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { EmptyState, Progress, Skeleton } from "@/components/ui/misc";
import { Modal } from "@/components/ui/modal";
import { Tabs } from "@/components/ui/tabs";
import { LoanStatusBadge, RepaymentBadge, SubsidyBadge } from "@/components/status-badge";

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "schedule", label: "Repayment schedule" },
  { value: "payments", label: "Payments" },
];

const PAYMENT_METHODS: PaymentMethod[] = ["UPI", "BANK_TRANSFER", "CASH", "CHEQUE", "SIMULATED"];
const FINANCE_ROLES = ["SUPER_ADMIN", "FINANCE"];

function planOf(loan: LoanApplication): FinancingPlan | null {
  return typeof loan.plan === "string" ? null : loan.plan;
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] text-slate-500">{label}</p>
      <p className="mt-0.5 text-xs font-medium text-ink-900">{value}</p>
    </div>
  );
}

export default function LoanDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("overview");

  const detail = useQuery({
    queryKey: qk.loan(id),
    queryFn: () => api.get<LoanDetail>(`/financing/loans/${id}`),
    enabled: Boolean(id),
  });

  const role = user?.role ?? null;
  const canReview = Boolean(role && FINANCE_ROLES.includes(role));

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: qk.loan(id) });
    queryClient.invalidateQueries({ queryKey: qk.loansAll });
    queryClient.invalidateQueries({ queryKey: ["payments"] });
    queryClient.invalidateQueries({ queryKey: qk.subsidies });
    queryClient.invalidateQueries({ queryKey: qk.dashboard });
    queryClient.invalidateQueries({ queryKey: qk.notificationsAll });
    queryClient.invalidateQueries({ queryKey: qk.unread });
  };

  const [reviewNote, setReviewNote] = useState("");
  const [approveOpen, setApproveOpen] = useState(false);
  const [approvedAmount, setApprovedAmount] = useState("");
  const [reviewError, setReviewError] = useState<string | null>(null);

  const review = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post(`/financing/loans/${id}/review`, body),
    onSuccess: () => {
      toast.success("Application updated");
      setApproveOpen(false);
      setReviewNote("");
      setApprovedAmount("");
      setReviewError(null);
      invalidate();
    },
    onError: (error: Error) => setReviewError(error.message),
  });

  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);

  const reject = useMutation({
    mutationFn: () =>
      api.post(`/financing/loans/${id}/review`, {
        action: "REJECT",
        rejectionReason: rejectReason.trim(),
        notes: reviewNote.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success("Application rejected");
      setRejectOpen(false);
      setRejectReason("");
      setReviewNote("");
      setRejectError(null);
      invalidate();
    },
    onError: (error: Error) => setRejectError(error.message),
  });

  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentInstalment, setPaymentInstalment] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("UPI");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentDate, setPaymentDate] = useState("");
  const [paymentNote, setPaymentNote] = useState("");
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const recordPayment = useMutation({
    mutationFn: () =>
      api.post(`/financing/payments`, {
        loanId: id,
        instalmentNo: paymentInstalment ? Number(paymentInstalment) : undefined,
        amountPaise: toPaise(paymentAmount),
        method: paymentMethod,
        reference: paymentReference.trim() || undefined,
        paidAt: paymentDate || undefined,
        note: paymentNote.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success("Payment recorded");
      setPaymentOpen(false);
      setPaymentInstalment("");
      setPaymentAmount("");
      setPaymentReference("");
      setPaymentDate("");
      setPaymentNote("");
      setPaymentError(null);
      invalidate();
    },
    onError: (error: Error) => setPaymentError(error.message),
  });

  if (detail.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (detail.isError || !detail.data) {
    return (
      <div className="space-y-4">
        <PageHeader title="Financing application" backHref="/financing" backLabel="Back to financing" />
        <ErrorPanel error={detail.error} onRetry={() => detail.refetch()} />
      </div>
    );
  }

  const { loan, schedule, payments, subsidy } = detail.data;
  const plan = planOf(loan);
  const installationId = refId(loan.installation);
  const openInstalments = (schedule?.instalments ?? []).filter((inst) => inst.paidPaise < inst.totalPaise);
  const canStartReview = canReview && loan.status === "SUBMITTED";
  const canDecide = canReview && ["SUBMITTED", "UNDER_REVIEW"].includes(loan.status);
  const canRecordPayment = canReview && loan.status === "APPROVED" && Boolean(schedule);
  const repaidPaise = (schedule?.totals.totalPaise ?? 0) - loan.outstandingBalancePaise;
  const repaidPercent = schedule?.totals.totalPaise ? (repaidPaise / schedule.totals.totalPaise) * 100 : 0;

  const openApprove = () => {
    setReviewNote("");
    setApprovedAmount(String(rupees(loan.approvedAmountPaise || loan.requestedAmountPaise)));
    setReviewError(null);
    setApproveOpen(true);
  };

  const openReject = () => {
    setReviewNote("");
    setRejectReason("");
    setRejectError(null);
    setRejectOpen(true);
  };

  const openPayment = () => {
    const first = openInstalments[0];
    setPaymentInstalment(first ? String(first.no) : "");
    setPaymentAmount(first ? String(rupees(first.totalPaise - first.paidPaise)) : "");
    setPaymentMethod("UPI");
    setPaymentReference("");
    setPaymentDate(new Date().toISOString().slice(0, 10));
    setPaymentNote("");
    setPaymentError(null);
    setPaymentOpen(true);
  };

  const selectInstalment = (value: string) => {
    setPaymentInstalment(value);
    const inst = openInstalments.find((item) => String(item.no) === value);
    setPaymentAmount(inst ? String(rupees(inst.totalPaise - inst.paidPaise)) : "");
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={loan.code}
        description={`${plan?.name ?? "Solar equipment financing"} · applied ${timeAgo(loan.appliedAt)}`}
        backHref="/financing"
        backLabel="Back to financing"
        meta={
          <>
            <LoanStatusBadge status={loan.status} />
            {subsidy ? <SubsidyBadge status={subsidy.status} /> : null}
            <span className="text-[11px] text-slate-400">
              {refName(loan.farmer) ?? "Farmer"} · {refName(loan.installation) ?? "Installation"}
            </span>
          </>
        }
        actions={
          <>
            {canStartReview ? (
              <Button
                variant="secondary"
                onClick={() => review.mutate({ action: "UNDER_REVIEW" })}
                isLoading={review.isPending}
              >
                Mark under review
              </Button>
            ) : null}
            {canDecide ? (
              <>
                <Button variant="danger" onClick={openReject} leftIcon={<XCircle className="h-4 w-4" />}>
                  Reject
                </Button>
                <Button onClick={openApprove} leftIcon={<CheckCircle2 className="h-4 w-4" />}>
                  Approve
                </Button>
              </>
            ) : null}
            {canRecordPayment ? (
              <Button
                variant={canDecide ? "secondary" : "primary"}
                onClick={openPayment}
                leftIcon={<Banknote className="h-4 w-4" />}
              >
                Record payment
              </Button>
            ) : null}
          </>
        }
      />

      <Tabs tabs={TABS} value={tab} onChange={setTab} className="w-fit" />

      {tab === "overview" ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <SectionCard title="Application summary" description={`Submitted ${formatDateTime(loan.appliedAt)}`}>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <Info label="Equipment cost" value={inr(loan.equipmentCostPaise)} />
                <Info label="Down payment" value={inr(loan.downPaymentPaise)} />
                <Info label="Requested amount" value={inr(loan.requestedAmountPaise)} />
                <Info label="Approved amount" value={loan.approvedAmountPaise ? inr(loan.approvedAmountPaise) : "—"} />
                <Info label="Subsidy" value={loan.subsidyPaise ? `${inr(loan.subsidyPaise)} (${subsidy?.percent ?? plan?.subsidyPercent ?? 0}%)` : "—"} />
                <Info label="Principal financed" value={loan.principalPaise ? inr(loan.principalPaise) : "—"} />
                <Info label="Interest rate" value={`${loan.annualInterestRate || plan?.annualInterestRate || 0}% p.a.`} />
                <Info label="Tenure" value={`${loan.tenureMonths || plan?.tenureMonths || 0} months`} />
                <Info label="Frequency" value={FREQUENCY_LABELS[loan.frequency]} />
                <Info label="Total payable" value={loan.totalPayablePaise ? inr(loan.totalPayablePaise) : "—"} />
                <Info label="Outstanding" value={loan.outstandingBalancePaise ? inr(loan.outstandingBalancePaise) : "—"} />
                <Info label="Purpose" value={loan.purpose || "—"} />
              </div>
              {plan ? (
                <div className="mt-4 rounded-lg border border-ink-100 bg-ink-50/60 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-ink-900">{plan.name}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">{plan.description || "Approved financing plan"}</p>
                    </div>
                    <Badge tone={plan.active ? "success" : "neutral"} dot>
                      {plan.active ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  <p className="mt-2 text-[11px] text-slate-500">
                    {plan.annualInterestRate}% p.a. · {plan.tenureMonths} months · {FREQUENCY_LABELS[plan.frequency]} ·{" "}
                    {plan.subsidyPercent}% subsidy · {plan.minDownPaymentPercent}% min. down payment
                  </p>
                </div>
              ) : null}
              {loan.documents.length > 0 ? (
                <div className="mt-4">
                  <p className="text-xs font-semibold text-ink-900">Documents</p>
                  <ul className="mt-2 space-y-1.5">
                    {loan.documents.map((doc, index) => (
                      <li key={`${doc.name}-${index}`} className="flex items-start gap-2 text-xs text-slate-600">
                        <FileText className="mt-0.5 h-3.5 w-3.5 text-slate-400" />
                        <span>
                          {doc.url ? (
                            <a href={doc.url} target="_blank" rel="noreferrer" className="font-medium text-brand-700 hover:text-brand-800">
                              {doc.name}
                            </a>
                          ) : (
                            <span className="font-medium text-ink-800">{doc.name}</span>
                          )}
                          {doc.note ? <span className="block text-[11px] text-slate-400">{doc.note}</span> : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </SectionCard>

            <SectionCard title="Review" description="Decision trail for this application">
              <div className="grid gap-3 sm:grid-cols-2">
                <Info label="Reviewed by" value={loan.reviewedBy ? refName(loan.reviewedBy) ?? "—" : "Not reviewed"} />
                <Info label="Reviewed at" value={loan.reviewedAt ? formatDateTime(loan.reviewedAt) : "—"} />
                <Info label="Notes" value={loan.notes || "—"} />
                {loan.rejectionReason ? <Info label="Rejection reason" value={loan.rejectionReason} /> : null}
              </div>
            </SectionCard>
          </div>

          <div className="space-y-4">
            <SectionCard title="Farmer">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                  <User className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink-900">{refName(loan.farmer) ?? "Farmer"}</p>
                  {typeof loan.farmer === "object" ? (
                    <p className="truncate text-xs text-slate-500">{loan.farmer.email ?? "—"}</p>
                  ) : null}
                  {typeof loan.farmer === "object" && loan.farmer.phone ? (
                    <p className="text-xs text-slate-500">{loan.farmer.phone}</p>
                  ) : null}
                </div>
              </div>
            </SectionCard>

            <SectionCard title="Installation">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-50 text-sky-700">
                  <MapPin className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  {installationId ? (
                    <Link href={`/installations/${installationId}`} className="text-sm font-semibold text-brand-700 hover:text-brand-800">
                      {refName(loan.installation) ?? "Installation"}
                    </Link>
                  ) : (
                    <p className="text-sm font-semibold text-ink-900">{refName(loan.installation) ?? "Installation"}</p>
                  )}
                  {typeof loan.installation === "object" ? (
                    <p className="text-xs text-slate-500">
                      {[loan.installation.location?.village, loan.installation.location?.district, loan.installation.location?.state]
                        .filter(Boolean)
                        .join(", ") || "—"}
                    </p>
                  ) : null}
                </div>
              </div>
            </SectionCard>

            {schedule ? (
              <SectionCard title="Repayment" description="Progress against the repayment schedule">
                <div className="flex items-end justify-between text-xs">
                  <span className="text-slate-500">Repaid</span>
                  <span className="font-semibold text-ink-900">{inr(repaidPaise)}</span>
                </div>
                <Progress value={repaidPercent} className="mt-2" tone={repaidPercent >= 100 ? "brand" : "info"} />
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                  <span>{Math.round(repaidPercent)}% of {inr(schedule.totals.totalPaise)}</span>
                  <span>{openInstalments.length} open instalments</span>
                </div>
                <Button variant="secondary" size="sm" className="mt-3 w-full" onClick={() => setTab("schedule")}>
                  View schedule
                </Button>
              </SectionCard>
            ) : null}

            {subsidy ? (
              <SectionCard title="Subsidy">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-ink-900">{inr(subsidy.amountPaise)}</p>
                    <p className="text-[11px] text-slate-500">{subsidy.percent}% of approved amount</p>
                  </div>
                  <SubsidyBadge status={subsidy.status} />
                </div>
                {subsidy.approvedAt ? (
                  <p className="mt-2 text-[11px] text-slate-400">Approved {formatDate(subsidy.approvedAt)}</p>
                ) : null}
              </SectionCard>
            ) : null}
          </div>
        </div>
      ) : null}

      {tab === "schedule" ? (
        <SectionCard
          title="Repayment schedule"
          description={schedule ? `${FREQUENCY_LABELS[schedule.frequency]} instalments · generated ${formatDate(schedule.generatedAt)}` : undefined}
          action={
            schedule ? (
              <div className="hidden gap-4 text-[11px] text-slate-500 sm:flex">
                <span>Principal {inr(schedule.totals.principalPaise)}</span>
                <span>Interest {inr(schedule.totals.interestPaise)}</span>
                <span className="font-semibold text-ink-900">Total {inr(schedule.totals.totalPaise)}</span>
              </div>
            ) : undefined
          }
        >
          {!schedule ? (
            <EmptyState
              icon={<Landmark className="h-5 w-5" />}
              title="No repayment schedule yet"
              description="A schedule is generated automatically when the application is approved."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-sm">
                <thead>
                  <tr className="border-b border-ink-100 text-left text-[10px] uppercase tracking-wide text-slate-500">
                    <th className="px-3 py-2 font-semibold">#</th>
                    <th className="px-3 py-2 font-semibold">Due date</th>
                    <th className="px-3 py-2 font-semibold">Principal</th>
                    <th className="px-3 py-2 font-semibold">Interest</th>
                    <th className="px-3 py-2 font-semibold">Total</th>
                    <th className="px-3 py-2 font-semibold">Paid</th>
                    <th className="px-3 py-2 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {schedule.instalments.map((inst) => (
                    <tr key={inst.no}>
                      <td className="px-3 py-2.5 text-xs font-semibold text-ink-800">{inst.no}</td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">{formatDate(inst.dueDate)}</td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">{inr(inst.principalPaise)}</td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">{inr(inst.interestPaise)}</td>
                      <td className="px-3 py-2.5 text-xs font-medium text-ink-900">{inr(inst.totalPaise)}</td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">
                        {inr(inst.paidPaise)}
                        {inst.paidPaise > 0 && inst.paidPaise < inst.totalPaise ? (
                          <Progress value={(inst.paidPaise / inst.totalPaise) * 100} className="mt-1.5 w-24" />
                        ) : null}
                      </td>
                      <td className="px-3 py-2.5">
                        <RepaymentBadge status={inst.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      ) : null}

      {tab === "payments" ? (
        <SectionCard
          title="Payments"
          description={`${payments.length} payment${payments.length === 1 ? "" : "s"} recorded`}
          action={
            canRecordPayment ? (
              <Button size="sm" variant="secondary" onClick={openPayment} leftIcon={<Banknote className="h-3.5 w-3.5" />}>
                Record payment
              </Button>
            ) : undefined
          }
        >
          {payments.length === 0 ? (
            <EmptyState
              icon={<Banknote className="h-5 w-5" />}
              title="No payments recorded"
              description="Collections against this loan will appear here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-sm">
                <thead>
                  <tr className="border-b border-ink-100 text-left text-[10px] uppercase tracking-wide text-slate-500">
                    <th className="px-3 py-2 font-semibold">Instalment</th>
                    <th className="px-3 py-2 font-semibold">Amount</th>
                    <th className="px-3 py-2 font-semibold">Method</th>
                    <th className="px-3 py-2 font-semibold">Reference</th>
                    <th className="px-3 py-2 font-semibold">Paid on</th>
                    <th className="px-3 py-2 font-semibold">Recorded by</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {payments.map((payment, index) => (
                    <tr key={docId(payment) ?? `${payment.paidAt}-${index}`}>
                      <td className="px-3 py-2.5 text-xs text-slate-600">
                        {payment.instalmentNo ? `#${payment.instalmentNo}` : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-xs font-semibold text-ink-900">{inr(payment.amountPaise)}</td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">{PAYMENT_METHOD_LABELS[payment.method]}</td>
                      <td className="px-3 py-2.5 text-xs text-slate-500">{payment.reference || "—"}</td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">{formatDateTime(payment.paidAt)}</td>
                      <td className="px-3 py-2.5 text-xs text-slate-500">
                        {payment.recordedBy ? refName(payment.recordedBy) ?? "—" : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      ) : null}

      <Modal
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        title="Approve application"
        description="Approve the loan amount. A repayment schedule and subsidy record will be generated automatically."
        footer={
          <>
            <Button variant="secondary" onClick={() => setApproveOpen(false)} disabled={review.isPending}>
              Cancel
            </Button>
            <Button
              onClick={() =>
                review.mutate({
                  action: "APPROVE",
                  approvedAmountPaise: toPaise(approvedAmount),
                  notes: reviewNote.trim() || undefined,
                })
              }
              isLoading={review.isPending}
              disabled={toPaise(approvedAmount) <= 0}
            >
              Approve
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field
            label="Approved amount (₹)"
            htmlFor="approvedAmount"
            required
            hint={`Requested ${inr(loan.requestedAmountPaise)} · plan limit ${inr(plan?.maxAmountPaise)}`}
          >
            <Input
              id="approvedAmount"
              type="number"
              min="0"
              inputMode="numeric"
              value={approvedAmount}
              onChange={(event) => setApprovedAmount(event.target.value)}
            />
          </Field>
          <Field
            label="Notes"
            htmlFor="approveNotes"
            hint={plan ? `Subsidy at ${plan.subsidyPercent}% will be applied to the approved amount.` : undefined}
          >
            <Textarea
              id="approveNotes"
              placeholder="Approval conditions or comments."
              value={reviewNote}
              onChange={(event) => setReviewNote(event.target.value)}
            />
          </Field>
          {reviewError ? <p className="text-xs font-medium text-rose-600">{reviewError}</p> : null}
        </div>
      </Modal>

      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Reject application"
        description="The farmer will be notified with the rejection reason."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejectOpen(false)} disabled={reject.isPending}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => reject.mutate()}
              isLoading={reject.isPending}
              disabled={rejectReason.trim().length < 3}
            >
              Reject application
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Rejection reason" htmlFor="rejectReason" required>
            <Textarea
              id="rejectReason"
              placeholder="Explain why the application cannot be approved."
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
            />
          </Field>
          <Field label="Internal notes" htmlFor="rejectNotes">
            <Textarea
              id="rejectNotes"
              placeholder="Optional notes for the finance team."
              value={reviewNote}
              onChange={(event) => setReviewNote(event.target.value)}
            />
          </Field>
          {rejectError ? <p className="text-xs font-medium text-rose-600">{rejectError}</p> : null}
        </div>
      </Modal>

      <Modal
        open={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        title="Record payment"
        description="Post a repayment against an open instalment."
        footer={
          <>
            <Button variant="secondary" onClick={() => setPaymentOpen(false)} disabled={recordPayment.isPending}>
              Cancel
            </Button>
            <Button
              onClick={() => recordPayment.mutate()}
              isLoading={recordPayment.isPending}
              disabled={toPaise(paymentAmount) <= 0}
            >
              Record payment
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Instalment" htmlFor="paymentInstalment" required>
            <Select id="paymentInstalment" value={paymentInstalment} onChange={(event) => selectInstalment(event.target.value)}>
              <option value="">Next open instalment</option>
              {openInstalments.map((inst) => (
                <option key={inst.no} value={inst.no}>
                  #{inst.no} · due {formatDate(inst.dueDate)} · {inr(inst.totalPaise - inst.paidPaise)} remaining
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Amount (₹)" htmlFor="paymentAmount" required>
              <Input
                id="paymentAmount"
                type="number"
                min="0"
                inputMode="numeric"
                value={paymentAmount}
                onChange={(event) => setPaymentAmount(event.target.value)}
              />
            </Field>
            <Field label="Paid on" htmlFor="paymentDate">
              <Input
                id="paymentDate"
                type="date"
                value={paymentDate}
                onChange={(event) => setPaymentDate(event.target.value)}
              />
            </Field>
            <Field label="Method" htmlFor="paymentMethod">
              <Select
                id="paymentMethod"
                value={paymentMethod}
                onChange={(event) => setPaymentMethod(event.target.value as PaymentMethod)}
              >
                {PAYMENT_METHODS.map((value) => (
                  <option key={value} value={value}>
                    {PAYMENT_METHOD_LABELS[value]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Reference" htmlFor="paymentReference">
              <Input
                id="paymentReference"
                placeholder="UPI/UTR or receipt number"
                value={paymentReference}
                onChange={(event) => setPaymentReference(event.target.value)}
              />
            </Field>
          </div>
          <Field label="Note" htmlFor="paymentNote">
            <Textarea
              id="paymentNote"
              placeholder="Optional note about this collection."
              value={paymentNote}
              onChange={(event) => setPaymentNote(event.target.value)}
            />
          </Field>
          {paymentError ? <p className="text-xs font-medium text-rose-600">{paymentError}</p> : null}
        </div>
      </Modal>
    </div>
  );
}
