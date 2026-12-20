import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { FinancingPlanModel } from '../src/models/FinancingPlan';
import { LoanApplicationModel } from '../src/models/LoanApplication';
import { RepaymentScheduleModel } from '../src/models/RepaymentSchedule';
import { PaymentModel } from '../src/models/Payment';
import { SubsidyModel } from '../src/models/Subsidy';
import { app, createInstallation, createUserWithSession, type TestUser } from './helpers/http';
import { setupTestDb, teardownTestDb } from './helpers/db';

let owner: TestUser;
let farmer: TestUser;
let otherFarmer: TestUser;
let finance: TestUser;
let technician: TestUser;
let planId: string;

beforeAll(async () => {
  await setupTestDb();
  owner = await createUserWithSession('OWNER');
  farmer = await createUserWithSession('FARMER');
  otherFarmer = await createUserWithSession('FARMER');
  finance = await createUserWithSession('FINANCE');
  technician = await createUserWithSession('TECHNICIAN');

  const plan = await FinancingPlanModel.create({
    name: 'Test Cold Chain Loan',
    description: 'Test plan',
    annualInterestRate: 8,
    tenureMonths: 12,
    frequency: 'MONTHLY',
    subsidyPercent: 25,
    minAmountPaise: 1_000_000,
    maxAmountPaise: 50_000_000,
    minDownPaymentPercent: 10,
    processingFeePercent: 0,
    active: true,
  });
  planId = String(plan._id);
});

afterAll(async () => {
  await teardownTestDb();
});

async function applyFor(installationId: string, overrides: Record<string, unknown> = {}) {
  return request(app)
    .post('/api/v1/financing/loans')
    .set('Cookie', farmer.cookie)
    .send({
      installationId,
      planId,
      equipmentCostPaise: 10_000_000,
      requestedAmountPaise: 8_000_000,
      downPaymentPaise: 1_000_000,
      purpose: 'Compressor upgrade',
      ...overrides,
    });
}

describe('financing', () => {
  it('approves a loan end to end, generating subsidy, schedule and outstanding balance', async () => {
    const installation = await createInstallation(owner.cookie, { farmer: farmer.id });
    const application = await applyFor(installation.id);
    expect(application.status).toBe(201);
    const loanId = application.body.data.id;
    expect(application.body.data.status).toBe('SUBMITTED');
    expect(application.body.data.code).toMatch(/^LOAN-/);

    const review = await request(app)
      .post(`/api/v1/financing/loans/${loanId}/review`)
      .set('Cookie', finance.cookie)
      .send({ action: 'APPROVE', approvedAmountPaise: 8_000_000, notes: 'Verified' });
    expect(review.status).toBe(200);
    expect(review.body.data.loan.status).toBe('APPROVED');
    expect(review.body.data.loan.subsidyPaise).toBe(2_000_000);
    expect(review.body.data.loan.principalPaise).toBe(6_000_000);
    expect(review.body.data.schedule.instalments).toHaveLength(12);
    expect(review.body.data.subsidy.status).toBe('APPROVED');

    const stored = await LoanApplicationModel.findById(loanId).lean();
    expect(stored?.outstandingBalancePaise).toBe(review.body.data.loan.totalPayablePaise);

    const schedule = await RepaymentScheduleModel.findOne({ loan: loanId }).lean();
    expect(schedule?.instalments.length).toBe(12);

    const payment = await request(app)
      .post('/api/v1/financing/payments')
      .set('Cookie', finance.cookie)
      .send({ loanId, amountPaise: 100_000, method: 'UPI', reference: 'TEST-UPI-001' });
    expect(payment.status).toBe(201);
    expect(payment.body.data.payment.amountPaise).toBe(100_000);

    const paymentDoc = await PaymentModel.findOne({ loan: loanId }).lean();
    expect(paymentDoc?.reference).toBe('TEST-UPI-001');

    const afterPayment = await LoanApplicationModel.findById(loanId).lean();
    expect(afterPayment?.outstandingBalancePaise).toBeLessThan(stored?.outstandingBalancePaise ?? 0);

    const subsidy = await SubsidyModel.findOne({ loan: loanId }).lean();
    expect(subsidy?.amountPaise).toBe(2_000_000);
  });

  it('returns serialisable ids for plans and loan detail records', async () => {
    const plans = await request(app).get('/api/v1/financing/plans').set('Cookie', farmer.cookie);
    expect(plans.status).toBe(200);
    expect(plans.body.data.some((plan: { id?: string; name: string }) => plan.id === planId && plan.name === 'Test Cold Chain Loan')).toBe(true);

    const installation = await createInstallation(owner.cookie, { farmer: farmer.id });
    const loanId = (await applyFor(installation.id)).body.data.id;
    const review = await request(app)
      .post(`/api/v1/financing/loans/${loanId}/review`)
      .set('Cookie', finance.cookie)
      .send({ action: 'APPROVE', approvedAmountPaise: 8_000_000, notes: 'Verified' });
    expect(review.status).toBe(200);

    const detail = await request(app).get(`/api/v1/financing/loans/${loanId}`).set('Cookie', farmer.cookie);
    expect(detail.status).toBe(200);
    expect(detail.body.data.loan.id).toBe(loanId);
    expect(detail.body.data.schedule.id).toBeTruthy();
    expect(detail.body.data.subsidy.id).toBeTruthy();
  });

  it('rejects applications with insufficient down payment', async () => {
    const installation = await createInstallation(owner.cookie, { farmer: farmer.id });
    const response = await applyFor(installation.id, { downPaymentPaise: 0 });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('DOWN_PAYMENT_REQUIRED');
  });

  it('prevents a farmer from applying for an installation they do not own', async () => {
    const installation = await createInstallation(owner.cookie, { farmer: otherFarmer.id });
    const response = await applyFor(installation.id);
    expect(response.status).toBe(403);
  });

  it('requires a reason to reject and records the decision', async () => {
    const installation = await createInstallation(owner.cookie, { farmer: farmer.id });
    const application = await applyFor(installation.id);
    const loanId = application.body.data.id;

    const missingReason = await request(app)
      .post(`/api/v1/financing/loans/${loanId}/review`)
      .set('Cookie', finance.cookie)
      .send({ action: 'REJECT' });
    expect(missingReason.status).toBe(400);
    expect(missingReason.body.error.code).toBe('REASON_REQUIRED');

    const rejected = await request(app)
      .post(`/api/v1/financing/loans/${loanId}/review`)
      .set('Cookie', finance.cookie)
      .send({ action: 'REJECT', rejectionReason: 'Incomplete land records' });
    expect(rejected.status).toBe(200);
    expect(rejected.body.data.loan.status).toBe('REJECTED');
    expect(rejected.body.data.loan.rejectionReason).toBe('Incomplete land records');
  });

  it('prevents farmers from reviewing their own applications', async () => {
    const installation = await createInstallation(owner.cookie, { farmer: farmer.id });
    const application = await applyFor(installation.id);
    const response = await request(app)
      .post(`/api/v1/financing/loans/${application.body.data.id}/review`)
      .set('Cookie', farmer.cookie)
      .send({ action: 'APPROVE' });
    expect(response.status).toBe(403);
  });

  it('scopes loan lists and details by role and ownership', async () => {
    const installation = await createInstallation(owner.cookie, { farmer: farmer.id });
    const application = await applyFor(installation.id);
    const loanId = application.body.data.id;

    const ownerList = await request(app).get('/api/v1/financing/loans').set('Cookie', owner.cookie);
    expect(ownerList.status).toBe(200);
    expect(ownerList.body.data.some((loan: { id: string }) => loan.id === loanId)).toBe(true);

    const farmerList = await request(app).get('/api/v1/financing/loans').set('Cookie', farmer.cookie);
    expect(farmerList.body.data.some((loan: { id: string }) => loan.id === loanId)).toBe(true);

    const outsiderList = await request(app).get('/api/v1/financing/loans').set('Cookie', otherFarmer.cookie);
    expect(outsiderList.body.data.some((loan: { id: string }) => loan.id === loanId)).toBe(false);

    const technicianList = await request(app).get('/api/v1/financing/loans').set('Cookie', technician.cookie);
    expect(technicianList.body.data).toHaveLength(0);

    const outsiderDetail = await request(app).get(`/api/v1/financing/loans/${loanId}`).set('Cookie', otherFarmer.cookie);
    expect(outsiderDetail.status).toBe(403);

    const financeList = await request(app)
      .get('/api/v1/financing/loans')
      .query({ farmer: farmer.id })
      .set('Cookie', finance.cookie);
    expect(financeList.body.data.some((loan: { id: string }) => loan.id === loanId)).toBe(true);
  });

  it('blocks financing for inactive installations and blocks deletion when loan records exist', async () => {
    const installation = await createInstallation(owner.cookie, { farmer: farmer.id });
    const application = await applyFor(installation.id);
    expect(application.status).toBe(201);

    const deactivated = await request(app).post(`/api/v1/installations/${installation.id}/deactivate`).set('Cookie', owner.cookie);
    expect(deactivated.status).toBe(200);

    const blocked = await applyFor(installation.id);
    expect(blocked.status).toBe(400);
    expect(blocked.body.error.code).toBe('INSTALLATION_INACTIVE');

    const cannotDelete = await request(app).delete(`/api/v1/installations/${installation.id}/permanent`).set('Cookie', owner.cookie);
    expect(cannotDelete.status).toBe(409);
    expect(cannotDelete.body.error.code).toBe('INSTALLATION_HAS_LOANS');
  });

  it('prevents duplicate final decisions', async () => {
    const installation = await createInstallation(owner.cookie, { farmer: farmer.id });
    const application = await applyFor(installation.id);
    const loanId = application.body.data.id;

    const first = await request(app)
      .post(`/api/v1/financing/loans/${loanId}/review`)
      .set('Cookie', finance.cookie)
      .send({ action: 'APPROVE' });
    expect(first.status).toBe(200);

    const duplicate = await request(app)
      .post(`/api/v1/financing/loans/${loanId}/review`)
      .set('Cookie', finance.cookie)
      .send({ action: 'APPROVE' });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('ALREADY_REVIEWED');
    expect(await RepaymentScheduleModel.countDocuments({ loan: loanId })).toBe(1);
  });
});
