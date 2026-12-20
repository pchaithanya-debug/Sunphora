import type { Request } from 'express';
import { Types } from 'mongoose';
import { FinancingPlanModel } from '../models/FinancingPlan';
import { LoanApplicationModel } from '../models/LoanApplication';
import { RepaymentScheduleModel } from '../models/RepaymentSchedule';
import { PaymentModel } from '../models/Payment';
import { SubsidyModel } from '../models/Subsidy';
import { InstallationModel } from '../models/Installation';
import { UserModel } from '../models/User';
import { AppError, forbidden, notFound } from '../utils/AppError';
import { generateAmortisation } from '../utils/money';
import { LOAN_CODE_PREFIX, makeCode } from '../utils/ids';
import { parsePagination, parseSort } from '../utils/pagination';
import { buildPaginationMeta } from '../utils/response';
import { auditService } from './auditService';
import { notificationService } from './notificationService';
import { installationService, type Actor } from './installationService';
import { emitToRole, emitToUser } from './realtime';

const FINANCE_ROLES = ['SUPER_ADMIN', 'FINANCE'];

async function notifyFarmer(farmerId: string, title: string, message: string, link: string, severity: 'INFO' | 'SUCCESS' | 'WARNING' | 'CRITICAL' = 'INFO') {
  await notificationService.notifyUsers([farmerId], {
    category: 'FINANCE',
    severity,
    title,
    message,
    link,
  });
}

export const financeService = {
  async listPlans(query: Record<string, unknown>) {
    const filter: Record<string, unknown> = {};
    if (query.active !== undefined) filter.active = query.active === 'true';
    if (query.search) filter.name = { $regex: String(query.search), $options: 'i' };
    return FinancingPlanModel.find(filter).sort({ active: -1, createdAt: -1 });
  },

  async createPlan(actor: Actor, input: Record<string, unknown>, req?: Request) {
    if (!FINANCE_ROLES.includes(actor.role)) throw forbidden('Only financial officers can manage financing plans');
    const plan = await FinancingPlanModel.create({
      name: input.name,
      description: input.description,
      annualInterestRate: input.annualInterestRate,
      tenureMonths: input.tenureMonths,
      frequency: input.frequency ?? 'MONTHLY',
      subsidyPercent: input.subsidyPercent ?? 0,
      minAmountPaise: input.minAmountPaise ?? 0,
      maxAmountPaise: input.maxAmountPaise,
      minDownPaymentPercent: input.minDownPaymentPercent ?? 0,
      processingFeePercent: input.processingFeePercent ?? 0,
      active: input.active ?? true,
    });
    await auditService.log({ req, action: 'FINANCING_PLAN_CREATED', entityType: 'FinancingPlan', entityId: String(plan._id), changes: { name: plan.name } });
    return plan;
  },

  async updatePlan(actor: Actor, id: string, input: Record<string, unknown>, req?: Request) {
    if (!FINANCE_ROLES.includes(actor.role)) throw forbidden('Only financial officers can manage financing plans');
    const plan = await FinancingPlanModel.findById(id);
    if (!plan) throw notFound('Financing plan not found');
    const mutable = ['name', 'description', 'annualInterestRate', 'tenureMonths', 'frequency', 'subsidyPercent', 'minAmountPaise', 'maxAmountPaise', 'minDownPaymentPercent', 'processingFeePercent', 'active'];
    for (const key of mutable) {
      if (input[key] !== undefined) (plan as unknown as Record<string, unknown>)[key] = input[key];
    }
    await plan.save();
    await auditService.log({ req, action: 'FINANCING_PLAN_UPDATED', entityType: 'FinancingPlan', entityId: id, changes: input });
    return plan;
  },

  async deletePlan(actor: Actor, id: string, req?: Request) {
    if (!FINANCE_ROLES.includes(actor.role)) throw forbidden('Only financial officers can manage financing plans');
    const plan = await FinancingPlanModel.findById(id);
    if (!plan) throw notFound('Financing plan not found');
    const linked = await LoanApplicationModel.exists({ plan: plan._id });
    if (linked) {
      if (!plan.active) return plan;
      plan.active = false;
      await plan.save();
      await auditService.log({ req, action: 'FINANCING_PLAN_DEACTIVATED', entityType: 'FinancingPlan', entityId: id, changes: { active: false } });
      return plan;
    }
    await plan.deleteOne();
    await auditService.log({ req, action: 'FINANCING_PLAN_DELETED', entityType: 'FinancingPlan', entityId: id, changes: { name: plan.name } });
    return { id, deleted: true };
  },

  async apply(
    actor: Actor,
    input: {
      installationId: string;
      planId: string;
      equipmentCostPaise: number;
      requestedAmountPaise: number;
      downPaymentPaise?: number;
      purpose?: string;
      documents?: Array<{ name: string; note?: string; url?: string }>;
    },
    req?: Request,
  ) {
    if (actor.role !== 'FARMER') throw forbidden('Only farmers can submit financing applications');
    const installation = await installationService.assertRead(actor, input.installationId);
    if (String(installation.farmer ?? '') !== actor.id) {
      throw forbidden('You can only apply for financing on installations assigned to you');
    }
    if (!installation.active) {
      throw new AppError(400, 'INSTALLATION_INACTIVE', 'Cannot apply for financing on an inactive installation');
    }
    const plan = await FinancingPlanModel.findById(input.planId);
    if (!plan || !plan.active) throw new AppError(400, 'PLAN_UNAVAILABLE', 'Selected financing plan is not available');
    if (input.requestedAmountPaise < plan.minAmountPaise) {
      throw new AppError(400, 'AMOUNT_TOO_LOW', `Minimum financing amount is ₹${(plan.minAmountPaise / 100).toLocaleString('en-IN')}`);
    }
    if (input.requestedAmountPaise > plan.maxAmountPaise) {
      throw new AppError(400, 'AMOUNT_TOO_HIGH', `Maximum financing amount is ₹${(plan.maxAmountPaise / 100).toLocaleString('en-IN')}`);
    }
    if (input.requestedAmountPaise > input.equipmentCostPaise) {
      throw new AppError(400, 'AMOUNT_EXCEEDS_COST', 'Requested amount cannot exceed the equipment cost');
    }
    const downPayment = input.downPaymentPaise ?? 0;
    const minDown = Math.round((input.equipmentCostPaise * plan.minDownPaymentPercent) / 100);
    if (downPayment < minDown) {
      throw new AppError(400, 'DOWN_PAYMENT_REQUIRED', `Minimum down payment is ₹${(minDown / 100).toLocaleString('en-IN')}`);
    }

    const existingActive = await LoanApplicationModel.findOne({
      installation: installation._id,
      farmer: actor.id,
      status: { $in: ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED'] },
    }).lean();
    if (existingActive) throw new AppError(409, 'ACTIVE_APPLICATION', 'An active financing application already exists for this installation');

    const loan = await LoanApplicationModel.create({
      code: makeCode(LOAN_CODE_PREFIX),
      farmer: actor.id,
      installation: installation._id,
      plan: plan._id,
      equipmentCostPaise: input.equipmentCostPaise,
      downPaymentPaise: downPayment,
      requestedAmountPaise: input.requestedAmountPaise,
      annualInterestRate: plan.annualInterestRate,
      tenureMonths: plan.tenureMonths,
      frequency: plan.frequency,
      status: 'SUBMITTED',
      documents: input.documents ?? [],
      purpose: input.purpose,
      appliedAt: new Date(),
    });

    await auditService.log({
      req,
      action: 'LOAN_APPLICATION_SUBMITTED',
      entityType: 'LoanApplication',
      entityId: String(loan._id),
      changes: { requestedAmountPaise: input.requestedAmountPaise, installation: input.installationId },
    });
    const officers = await UserModel.find({ role: { $in: ['FINANCE', 'SUPER_ADMIN'] }, active: true }).select('_id').lean();
    await notificationService.notifyUsers(officers.map((o) => String(o._id)), {
      category: 'FINANCE',
      severity: 'INFO',
      title: 'New financing application',
      message: `${loan.code} submitted for ${installation.name} (₹${(input.requestedAmountPaise / 100).toLocaleString('en-IN')}).`,
      link: `/financing/${String(loan._id)}`,
    });
    const payload = { loanId: String(loan._id), status: loan.status };
    emitToRole('FINANCE', 'finance:updated', payload);
    emitToRole('SUPER_ADMIN', 'finance:updated', payload);
    emitToUser(actor.id, 'finance:updated', payload);
    return loan;
  },

  async listLoans(actor: Actor, query: Record<string, unknown>) {
    const { page, limit, skip } = parsePagination(query);
    const filter: Record<string, unknown> = {};
    if (query.status) filter.status = query.status;
    if (actor.role === 'FARMER') {
      filter.farmer = new Types.ObjectId(actor.id);
    } else if (actor.role === 'OWNER') {
      const ids = await InstallationModel.find({ owner: actor.id }).distinct('_id');
      filter.installation = { $in: ids };
    } else if (FINANCE_ROLES.includes(actor.role)) {
      if (query.farmer) filter.farmer = new Types.ObjectId(String(query.farmer));
      if (query.installation) filter.installation = new Types.ObjectId(String(query.installation));
    } else {
      return { items: [], meta: buildPaginationMeta(page, limit, 0) };
    }
    if (query.search) {
      const term = String(query.search).trim();
      filter.$or = [{ code: { $regex: term, $options: 'i' } }, { purpose: { $regex: term, $options: 'i' } }];
    }
    const sort = parseSort(query.sort, ['appliedAt', 'requestedAmountPaise', 'status', 'createdAt'], '-appliedAt');
    const [items, total] = await Promise.all([
      LoanApplicationModel.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('farmer', 'name email phone')
        .populate('installation', 'code name type location')
        .populate('plan', 'name annualInterestRate tenureMonths subsidyPercent'),
      LoanApplicationModel.countDocuments(filter),
    ]);
    return { items, meta: buildPaginationMeta(page, limit, total) };
  },

  async getLoan(actor: Actor, id: string) {
    const loan = await LoanApplicationModel.findById(id)
      .populate('farmer', 'name email phone address')
      .populate('installation', 'code name type location')
      .populate('plan')
      .populate('reviewedBy', 'name role');
    if (!loan) throw notFound('Loan application not found');
    const allowed =
      FINANCE_ROLES.includes(actor.role) ||
      String(loan.farmer?._id ?? loan.farmer) === actor.id ||
      (actor.role === 'OWNER' &&
        Boolean(await InstallationModel.exists({ _id: loan.installation, owner: actor.id })));
    if (!allowed) throw forbidden('You do not have access to this application');
    const [schedule, payments, subsidy] = await Promise.all([
      RepaymentScheduleModel.findOne({ loan: loan._id }).lean(),
      PaymentModel.find({ loan: loan._id }).sort({ paidAt: -1 }),
      SubsidyModel.findOne({ loan: loan._id }).lean(),
    ]);
    const patchedSchedule = schedule
      ? {
          ...schedule,
          id: String((schedule as { _id: unknown })._id),
          instalments: schedule.instalments.map((inst) => {
            const total = Number(inst.totalPaise ?? 0);
            const paid = Number(inst.paidPaise ?? 0);
            let status = inst.status;
            if (paid >= total && total > 0) status = 'PAID';
            else if (new Date(inst.dueDate).getTime() < Date.now()) status = 'OVERDUE';
            else if (paid > 0) status = 'PARTIALLY_PAID';
            return { ...inst, status };
          }),
        }
      : null;
    return { loan: loan.toJSON(), schedule: patchedSchedule, payments, subsidy: subsidy ? { ...subsidy, id: String((subsidy as { _id: unknown })._id) } : null };
  },

  async review(
    actor: Actor,
    id: string,
    input: { action: 'UNDER_REVIEW' | 'APPROVE' | 'REJECT'; approvedAmountPaise?: number; rejectionReason?: string; notes?: string },
    req?: Request,
  ) {
    if (!FINANCE_ROLES.includes(actor.role)) throw forbidden('Only financial officers can review applications');
    const loan = await LoanApplicationModel.findById(id);
    if (!loan) throw notFound('Loan application not found');
    if (!['SUBMITTED', 'UNDER_REVIEW'].includes(loan.status)) {
      throw new AppError(409, 'ALREADY_REVIEWED', 'This application has already been reviewed');
    }
    const plan = await FinancingPlanModel.findById(loan.plan);
    if (!plan) throw notFound('Financing plan not found');

    if (input.action === 'UNDER_REVIEW') {
      const updated = await LoanApplicationModel.findOneAndUpdate(
        { _id: id, status: 'SUBMITTED' },
        { $set: { status: 'UNDER_REVIEW', reviewedBy: new Types.ObjectId(actor.id), reviewedAt: new Date(), ...(input.notes ? { notes: input.notes } : {}) } },
        { new: true },
      );
      if (!updated) {
        if (loan.status === 'UNDER_REVIEW') return this.getLoan(actor, id);
        throw new AppError(409, 'INVALID_STATE', 'Only submitted applications can be marked under review');
      }
      await auditService.log({ req, action: 'LOAN_UNDER_REVIEW', entityType: 'LoanApplication', entityId: id, changes: { status: 'UNDER_REVIEW' } });
      await notifyFarmer(String(updated.farmer), 'Financing application under review', `${updated.code} is now under review.`, `/financing/${id}`, 'INFO');
      const payload = { loanId: id, status: 'UNDER_REVIEW' };
      emitToUser(String(updated.farmer), 'finance:updated', payload);
      emitToRole('FINANCE', 'finance:updated', payload);
      emitToRole('SUPER_ADMIN', 'finance:updated', payload);
      return this.getLoan(actor, id);
    }

    if (input.action === 'REJECT') {
      if (!input.rejectionReason) throw new AppError(400, 'REASON_REQUIRED', 'A rejection reason is required');
      const updated = await LoanApplicationModel.findOneAndUpdate(
        { _id: id, status: { $in: ['SUBMITTED', 'UNDER_REVIEW'] } },
        {
          $set: {
            status: 'REJECTED',
            rejectionReason: input.rejectionReason,
            reviewedBy: new Types.ObjectId(actor.id),
            reviewedAt: new Date(),
            ...(input.notes ? { notes: input.notes } : {}),
          },
        },
        { new: true },
      );
      if (!updated) throw new AppError(409, 'ALREADY_REVIEWED', 'This application has already been reviewed');
      await auditService.log({ req, action: 'LOAN_REJECTED', entityType: 'LoanApplication', entityId: id, changes: { reason: input.rejectionReason } });
      await notifyFarmer(String(updated.farmer), 'Financing application rejected', `${updated.code} was rejected: ${input.rejectionReason}`, `/financing/${id}`, 'WARNING');
      const payload = { loanId: id, status: 'REJECTED' };
      emitToUser(String(updated.farmer), 'finance:updated', payload);
      emitToRole('FINANCE', 'finance:updated', payload);
      emitToRole('SUPER_ADMIN', 'finance:updated', payload);
      return this.getLoan(actor, id);
    }

    const approvedAmount = input.approvedAmountPaise ?? loan.requestedAmountPaise;
    if (approvedAmount <= 0) throw new AppError(400, 'INVALID_AMOUNT', 'Approved amount must be greater than zero');
    if (approvedAmount > loan.requestedAmountPaise) throw new AppError(400, 'AMOUNT_EXCEEDS_REQUEST', 'Approved amount cannot exceed the requested amount');
    if (approvedAmount > plan.maxAmountPaise) throw new AppError(400, 'AMOUNT_EXCEEDS_LIMIT', 'Approved amount exceeds the plan limit');
    if (approvedAmount > loan.equipmentCostPaise - (loan.downPaymentPaise ?? 0)) {
      throw new AppError(400, 'AMOUNT_EXCEEDS_FINANCEABLE', 'Approved amount exceeds financeable equipment cost');
    }

    const subsidy = Math.round((approvedAmount * plan.subsidyPercent) / 100);
    const principal = approvedAmount - subsidy;
    if (principal <= 0) throw new AppError(400, 'INVALID_PRINCIPAL', 'Subsidy covers the entire approved amount; nothing to finance');

    const claim = await LoanApplicationModel.findOneAndUpdate(
      { _id: id, status: { $in: ['SUBMITTED', 'UNDER_REVIEW'] } },
      { $set: { status: 'UNDER_REVIEW', reviewedBy: new Types.ObjectId(actor.id), reviewedAt: new Date() } },
      { new: true },
    );
    if (!claim) throw new AppError(409, 'ALREADY_REVIEWED', 'This application has already been reviewed');

    const amortisation = generateAmortisation(principal, plan.annualInterestRate, plan.tenureMonths, plan.frequency, new Date());
    let schedule;
    try {
      schedule = await RepaymentScheduleModel.create({
        loan: loan._id,
        frequency: plan.frequency,
        instalments: amortisation.instalments.map((inst) => ({
          no: inst.no,
          dueDate: inst.dueDate,
          principalPaise: inst.principalPaise,
          interestPaise: inst.interestPaise,
          totalPaise: inst.totalPaise,
          paidPaise: 0,
          status: 'PENDING',
        })),
        totals: {
          principalPaise: principal,
          interestPaise: amortisation.totalInterestPaise,
          totalPaise: amortisation.totalPayablePaise,
        },
        generatedAt: new Date(),
      });
    } catch (error) {
      await LoanApplicationModel.updateOne({ _id: id, status: 'UNDER_REVIEW' }, { $set: { status: loan.status } });
      throw error;
    }

    try {
      const approved = await LoanApplicationModel.findOneAndUpdate(
        { _id: id, status: 'UNDER_REVIEW' },
        {
          $set: {
            status: 'APPROVED',
            approvedAmountPaise: approvedAmount,
            subsidyPaise: subsidy,
            principalPaise: principal,
            annualInterestRate: plan.annualInterestRate,
            tenureMonths: plan.tenureMonths,
            frequency: plan.frequency,
            totalPayablePaise: amortisation.totalPayablePaise,
            outstandingBalancePaise: amortisation.totalPayablePaise,
            repaymentSchedule: schedule._id,
            reviewedBy: new Types.ObjectId(actor.id),
            reviewedAt: new Date(),
            ...(input.notes ? { notes: input.notes } : { notes: loan.notes }),
          },
        },
        { new: true },
      );
      if (!approved) throw new AppError(409, 'ALREADY_REVIEWED', 'This application has already been reviewed');
      await SubsidyModel.findOneAndUpdate(
        { loan: loan._id },
        {
          $setOnInsert: {
            loan: loan._id,
            farmer: loan.farmer,
            percent: plan.subsidyPercent,
            amountPaise: subsidy,
            status: 'APPROVED',
            approvedBy: actor.id,
            approvedAt: new Date(),
            note: `Subsidy applied under plan ${plan.name}`,
          },
        },
        { upsert: true, new: true },
      );
    } catch (error) {
      await RepaymentScheduleModel.deleteOne({ _id: schedule._id });
      await LoanApplicationModel.updateOne({ _id: id, status: 'UNDER_REVIEW' }, { $set: { status: loan.status, repaymentSchedule: undefined } });
      throw error;
    }

    await auditService.log({
      req,
      action: 'LOAN_APPROVED',
      entityType: 'LoanApplication',
      entityId: id,
      changes: { approvedAmountPaise: approvedAmount, subsidyPaise: subsidy, principalPaise: principal },
    });
    await notifyFarmer(
      String(loan.farmer),
      'Financing application approved',
      `${loan.code} approved for ₹${(approvedAmount / 100).toLocaleString('en-IN')} (subsidy ₹${(subsidy / 100).toLocaleString('en-IN')}).`,
      `/financing/${id}`,
      'SUCCESS',
    );
    const payload = { loanId: id, status: 'APPROVED' };
    emitToUser(String(loan.farmer), 'finance:updated', payload);
    emitToRole('FINANCE', 'finance:updated', payload);
    emitToRole('SUPER_ADMIN', 'finance:updated', payload);
    return this.getLoan(actor, id);
  },

  async recordPayment(
    actor: Actor,
    input: { loanId: string; instalmentNo?: number; amountPaise: number; method?: string; reference?: string; paidAt?: string; note?: string },
    req?: Request,
  ) {
    if (!FINANCE_ROLES.includes(actor.role)) throw forbidden('Only financial officers can record payments');
    const loan = await LoanApplicationModel.findById(input.loanId);
    if (!loan) throw notFound('Loan application not found');
    if (loan.status !== 'APPROVED') throw new AppError(400, 'INVALID_STATE', 'Payments can only be recorded for approved loans');
    const schedule = await RepaymentScheduleModel.findOne({ loan: loan._id });
    if (!schedule) throw notFound('Repayment schedule not found');

    let instalment = input.instalmentNo
      ? schedule.instalments.find((inst) => inst.no === input.instalmentNo)
      : schedule.instalments.find((inst) => (inst.paidPaise ?? 0) < inst.totalPaise);
    if (!instalment) throw new AppError(400, 'INSTALMENT_NOT_FOUND', 'No open instalment found for this payment');
    const remaining = instalment.totalPaise - (instalment.paidPaise ?? 0);
    if (input.amountPaise > remaining) {
      throw new AppError(400, 'AMOUNT_EXCEEDS_INSTALMENT', `Payment exceeds the remaining instalment amount of ₹${(remaining / 100).toLocaleString('en-IN')}`);
    }
    if (input.amountPaise <= 0) throw new AppError(400, 'INVALID_AMOUNT', 'Payment amount must be greater than zero');

    const currentPaid = Number(instalment.paidPaise ?? 0);
    const nextPaid = currentPaid + input.amountPaise;
    const paidInFull = nextPaid >= Number(instalment.totalPaise ?? 0);
    const claimed = await RepaymentScheduleModel.findOneAndUpdate(
      {
        _id: schedule._id,
        'instalments.no': instalment.no,
        'instalments.paidPaise': currentPaid,
      },
      {
        $set: {
          'instalments.$.paidPaise': nextPaid,
          'instalments.$.status': paidInFull ? 'PAID' : 'PARTIALLY_PAID',
          ...(paidInFull ? { 'instalments.$.paidAt': new Date() } : {}),
        },
      },
      { new: true },
    );
    if (!claimed) throw new AppError(409, 'PAYMENT_CONFLICT', 'This instalment changed while recording the payment. Please retry.');

    let payment;
    try {
      payment = await PaymentModel.create({
        loan: loan._id,
        schedule: schedule._id,
        instalmentNo: instalment.no,
        amountPaise: input.amountPaise,
        method: input.method ?? 'SIMULATED',
        reference: input.reference,
        paidAt: input.paidAt ? new Date(input.paidAt) : new Date(),
        recordedBy: actor.id,
        note: input.note,
      });

      const totalPaid = claimed.instalments.reduce((sum, inst) => sum + Number(inst.paidPaise ?? 0), 0);
      const outstandingBalancePaise = Math.max(0, Number(loan.totalPayablePaise ?? 0) - totalPaid);
      const updatedLoan = await LoanApplicationModel.findOneAndUpdate(
        { _id: loan._id, status: 'APPROVED' },
        { $set: { outstandingBalancePaise } },
        { new: true },
      );
      if (!updatedLoan) throw new AppError(409, 'PAYMENT_CONFLICT', 'Loan status changed while recording the payment. Please retry.');
      loan.outstandingBalancePaise = outstandingBalancePaise;
    } catch (error) {
      if (payment) await PaymentModel.deleteOne({ _id: payment._id });
      await RepaymentScheduleModel.updateOne(
        { _id: schedule._id, 'instalments.no': instalment.no },
        {
          $set: {
            'instalments.$.paidPaise': currentPaid,
            'instalments.$.status': instalment.status,
            ...(instalment.paidAt ? { 'instalments.$.paidAt': instalment.paidAt } : {}),
          },
          ...(instalment.paidAt ? {} : { $unset: { 'instalments.$.paidAt': '' } }),
        },
      );
      throw error;
    }

    await auditService.log({
      req,
      action: 'PAYMENT_RECORDED',
      entityType: 'Payment',
      entityId: String(payment._id),
      changes: { loan: String(loan._id), amountPaise: input.amountPaise, instalmentNo: instalment.no },
    });
    await notificationService.notifyUsers([String(loan.farmer)], {
      category: 'REPAYMENT',
      severity: 'SUCCESS',
      title: 'Payment recorded',
      message: `₹${(input.amountPaise / 100).toLocaleString('en-IN')} recorded for ${loan.code}. Outstanding ₹${(loan.outstandingBalancePaise / 100).toLocaleString('en-IN')}.`,
      link: `/financing/${String(loan._id)}`,
    });
    const payload = { loanId: String(loan._id), status: loan.status };
    emitToUser(String(loan.farmer), 'finance:updated', payload);
    emitToRole('FINANCE', 'finance:updated', payload);
    emitToRole('SUPER_ADMIN', 'finance:updated', payload);
    return { payment: payment.toJSON(), outstandingBalancePaise: loan.outstandingBalancePaise };
  },

  async listPayments(actor: Actor, query: Record<string, unknown>) {
    const filter: Record<string, unknown> = {};
    if (query.loan) filter.loan = new Types.ObjectId(String(query.loan));
    if (actor.role === 'FARMER') {
      const loans = await LoanApplicationModel.find({ farmer: actor.id }).distinct('_id');
      filter.loan = { $in: loans };
    } else if (actor.role === 'OWNER') {
      const ids = await InstallationModel.find({ owner: actor.id }).distinct('_id');
      const loans = await LoanApplicationModel.find({ installation: { $in: ids } }).distinct('_id');
      filter.loan = { $in: loans };
    } else if (!FINANCE_ROLES.includes(actor.role)) {
      filter.loan = { $in: [] };
    }
    const { page, limit, skip } = parsePagination(query, 20, 100);
    const [items, total] = await Promise.all([
      PaymentModel.find(filter)
        .sort({ paidAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('loan', 'code')
        .populate('recordedBy', 'name'),
      PaymentModel.countDocuments(filter),
    ]);
    return { items, meta: buildPaginationMeta(page, limit, total) };
  },

  async listSubsidies(actor: Actor, query: Record<string, unknown>) {
    if (!FINANCE_ROLES.includes(actor.role) && actor.role !== 'FARMER') {
      throw forbidden('You do not have access to subsidy records');
    }
    const filter: Record<string, unknown> = {};
    if (actor.role === 'FARMER') filter.farmer = new Types.ObjectId(actor.id);
    const subsidies = await SubsidyModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('loan', 'code status')
      .populate('farmer', 'name email');
    return subsidies;
  },
};
