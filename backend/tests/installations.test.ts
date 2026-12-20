import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { SensorModel } from '../src/models/Sensor';
import { ServiceScheduleModel } from '../src/models/ServiceSchedule';
import { createInstallation, createUserWithSession, app, type TestUser } from './helpers/http';
import { setupTestDb, teardownTestDb } from './helpers/db';

let owner: TestUser;
let otherOwner: TestUser;
let farmer: TestUser;
let otherFarmer: TestUser;
let admin: TestUser;
let finance: TestUser;
let technician: TestUser;

beforeAll(async () => {
  await setupTestDb();
  owner = await createUserWithSession('OWNER');
  otherOwner = await createUserWithSession('OWNER');
  farmer = await createUserWithSession('FARMER');
  otherFarmer = await createUserWithSession('FARMER');
  admin = await createUserWithSession('SUPER_ADMIN');
  finance = await createUserWithSession('FINANCE');
  technician = await createUserWithSession('TECHNICIAN');
});

afterAll(async () => {
  await teardownTestDb();
});

describe('installations', () => {
  it('registers a cold storage installation and provisions sensors and a preventive schedule', async () => {
    const installation = await createInstallation(owner.cookie, { farmer: farmer.id });

    expect(installation.code).toMatch(/^CS-/);
    expect(installation.type).toBe('COLD_STORAGE');
    expect(installation.operationalStatus).toBe('OPERATIONAL');
    expect(String(installation.farmer)).toBe(farmer.id);

    const sensors = await SensorModel.find({ installation: installation.id }).lean();
    expect(sensors.map((sensor) => sensor.type).sort()).toEqual(
      ['BATTERY', 'COOLING', 'DOOR', 'HUMIDITY', 'SOLAR_POWER', 'TEMPERATURE'].sort(),
    );
    expect(sensors.every((sensor) => sensor.status === 'ONLINE')).toBe(true);

    const schedules = await ServiceScheduleModel.find({ installation: installation.id }).lean();
    expect(schedules).toHaveLength(1);
    expect(schedules[0].basis).toBe('DATE');
  });

  it('scopes the installation list to the owner and assigned farmer', async () => {
    const installation = await createInstallation(owner.cookie, { farmer: farmer.id });

    const ownerList = await request(app).get('/api/v1/installations').set('Cookie', owner.cookie);
    expect(ownerList.status).toBe(200);
    expect(ownerList.body.data.some((item: { id: string }) => item.id === installation.id)).toBe(true);

    const farmerList = await request(app).get('/api/v1/installations').set('Cookie', farmer.cookie);
    expect(farmerList.status).toBe(200);
    expect(farmerList.body.data.every((item: { farmer: string | { id: string } }) => {
      const farmerId = typeof item.farmer === 'string' ? item.farmer : item.farmer?.id;
      return farmerId === farmer.id;
    })).toBe(true);

    const outsiderList = await request(app).get('/api/v1/installations').set('Cookie', otherOwner.cookie);
    expect(outsiderList.status).toBe(200);
    expect(outsiderList.body.data.some((item: { id: string }) => item.id === installation.id)).toBe(false);

    const adminList = await request(app).get('/api/v1/installations').set('Cookie', admin.cookie);
    expect(adminList.body.data.some((item: { id: string }) => item.id === installation.id)).toBe(true);
  });

  it('returns full installation detail with sensors to authorised users only', async () => {
    const installation = await createInstallation(owner.cookie, { farmer: farmer.id });

    const detail = await request(app).get(`/api/v1/installations/${installation.id}`).set('Cookie', owner.cookie);
    expect(detail.status).toBe(200);
    expect(detail.body.data.installation.id).toBe(installation.id);
    expect(detail.body.data.sensors).toHaveLength(6);
    expect(detail.body.data.schedules).toHaveLength(1);
    expect(detail.body.data.schedules[0].id).toBeTruthy();

    const assignedFarmer = await request(app).get(`/api/v1/installations/${installation.id}`).set('Cookie', farmer.cookie);
    expect(assignedFarmer.status).toBe(200);

    const forbidden = await request(app).get(`/api/v1/installations/${installation.id}`).set('Cookie', otherOwner.cookie);
    expect(forbidden.status).toBe(403);

    const forbiddenFarmer = await request(app).get(`/api/v1/installations/${installation.id}`).set('Cookie', otherFarmer.cookie);
    expect(forbiddenFarmer.status).toBe(403);
  });

  it('keeps installation query filters inside the actor scope', async () => {
    const owned = await createInstallation(owner.cookie, { farmer: farmer.id });
    await createInstallation(otherOwner.cookie, { farmer: otherFarmer.id });

    const spoofed = await request(app)
      .get('/api/v1/installations')
      .query({ owner: otherOwner.id })
      .set('Cookie', owner.cookie);
    expect(spoofed.status).toBe(200);
    expect(spoofed.body.data.some((item: { id: string }) => item.id === owned.id)).toBe(true);
    expect(spoofed.body.data.some((item: { owner: string }) => item.owner === otherOwner.id)).toBe(false);

    const financeSpoof = await request(app)
      .get('/api/v1/installations')
      .query({ owner: otherOwner.id })
      .set('Cookie', admin.cookie);
    expect(
      financeSpoof.body.data.every((item: { owner?: string | { id: string } }) => {
        const ownerId = typeof item.owner === 'string' ? item.owner : item.owner?.id;
        return ownerId === otherOwner.id;
      }),
    ).toBe(true);
  });

  it('scopes user options and user records by actor permissions', async () => {
    await createInstallation(owner.cookie, { farmer: farmer.id });

    const options = await request(app)
      .get('/api/v1/users/options')
      .query({ roles: 'OWNER,FARMER' })
      .set('Cookie', owner.cookie);
    expect(options.status).toBe(200);
    expect(options.body.data.some((item: { id: string }) => item.id === farmer.id)).toBe(true);
    expect(options.body.data.some((item: { id: string }) => item.id === otherFarmer.id)).toBe(false);

    const deniedRoles = await request(app)
      .get('/api/v1/users/options')
      .query({ roles: 'SUPER_ADMIN' })
      .set('Cookie', owner.cookie);
    expect(deniedRoles.status).toBe(400);

    const users = await request(app).get('/api/v1/users').set('Cookie', owner.cookie);
    expect(users.status).toBe(200);
    expect(users.body.data.some((item: { id: string }) => item.id === otherFarmer.id)).toBe(false);

    const forbiddenUser = await request(app).get(`/api/v1/users/${otherFarmer.id}`).set('Cookie', owner.cookie);
    expect(forbiddenUser.status).toBe(403);
  });

  it('allows only administrators and owners to register installations', async () => {
    const body = {
      name: 'Role check cold store',
      type: 'COLD_STORAGE',
      location: { village: 'Test Village', district: 'Pune', state: 'Maharashtra', latitude: 18.5, longitude: 73.8 },
      coldStorage: { capacityTonnes: 10, product: 'Onion' },
    };

    for (const user of [farmer, finance, technician]) {
      const denied = await request(app).post('/api/v1/installations').set('Cookie', user.cookie).send(body);
      expect(denied.status).toBe(403);
    }

    const createdByOwner = await request(app)
      .post('/api/v1/installations')
      .set('Cookie', owner.cookie)
      .send({ ...body, name: 'Owner registered site' });
    expect(createdByOwner.status).toBe(201);
    expect(String(createdByOwner.body.data.owner)).toBe(owner.id);

    const spoofedOwner = await request(app)
      .post('/api/v1/installations')
      .set('Cookie', owner.cookie)
      .send({ ...body, name: 'Spoofed owner site', owner: otherOwner.id });
    expect(spoofedOwner.status).toBe(403);

    const createdByAdmin = await request(app)
      .post('/api/v1/installations')
      .set('Cookie', admin.cookie)
      .send({ ...body, name: 'Admin registered site', owner: otherOwner.id, farmer: otherFarmer.id });
    expect(createdByAdmin.status).toBe(201);
    expect(String(createdByAdmin.body.data.owner)).toBe(otherOwner.id);
    expect(String(createdByAdmin.body.data.farmer)).toBe(otherFarmer.id);
  });

  it('scopes every newly registered installation by role and assignment', async () => {
    const owned = await createInstallation(owner.cookie, { farmer: farmer.id, name: 'Owner site visibility' });
    const adminOwned = await createInstallation(admin.cookie, { owner: otherOwner.id, farmer: otherFarmer.id, name: 'Admin site visibility' });

    const visibleIds = async (user: TestUser) => {
      const response = await request(app).get('/api/v1/installations').set('Cookie', user.cookie);
      expect(response.status).toBe(200);
      return new Set<string>(response.body.data.map((item: { id: string }) => item.id));
    };

    const ownerIds = await visibleIds(owner);
    expect(ownerIds.has(owned.id)).toBe(true);
    expect(ownerIds.has(adminOwned.id)).toBe(false);

    const farmerIds = await visibleIds(farmer);
    expect(farmerIds.has(owned.id)).toBe(true);
    expect(farmerIds.has(adminOwned.id)).toBe(false);

    const otherOwnerIds = await visibleIds(otherOwner);
    expect(otherOwnerIds.has(adminOwned.id)).toBe(true);
    expect(otherOwnerIds.has(owned.id)).toBe(false);

    const otherFarmerIds = await visibleIds(otherFarmer);
    expect(otherFarmerIds.has(adminOwned.id)).toBe(true);
    expect(otherFarmerIds.has(owned.id)).toBe(false);

    const adminIds = await visibleIds(admin);
    expect(adminIds.has(owned.id)).toBe(true);
    expect(adminIds.has(adminOwned.id)).toBe(true);

    const financeIds = await visibleIds(finance);
    expect(financeIds.has(owned.id)).toBe(true);
    expect(financeIds.has(adminOwned.id)).toBe(true);

    const technicianIds = await visibleIds(technician);
    expect(technicianIds.has(owned.id)).toBe(false);
    expect(technicianIds.has(adminOwned.id)).toBe(false);

    const detailStatus = async (user: TestUser, id: string) =>
      (await request(app).get(`/api/v1/installations/${id}`).set('Cookie', user.cookie)).status;
    expect(await detailStatus(owner, owned.id)).toBe(200);
    expect(await detailStatus(farmer, owned.id)).toBe(200);
    expect(await detailStatus(otherOwner, owned.id)).toBe(403);
    expect(await detailStatus(otherFarmer, owned.id)).toBe(403);
    expect(await detailStatus(admin, owned.id)).toBe(200);
    expect(await detailStatus(finance, owned.id)).toBe(200);
    expect(await detailStatus(technician, owned.id)).toBe(403);
  });

  it('grants a technician access to a new installation only after assignment', async () => {
    const installation = await createInstallation(owner.cookie, { farmer: farmer.id, name: 'Technician visibility' });
    const denied = await request(app)
      .get(`/api/v1/installations/${installation.id}`)
      .set('Cookie', technician.cookie);
    expect(denied.status).toBe(403);

    const requestDoc = await request(app)
      .post('/api/v1/maintenance')
      .set('Cookie', farmer.cookie)
      .send({ installation: installation.id, title: 'Inspect visibility access', priority: 'MEDIUM' });
    expect(requestDoc.status).toBe(201);

    const assigned = await request(app)
      .post(`/api/v1/maintenance/${requestDoc.body.data.id}/assign`)
      .set('Cookie', owner.cookie)
      .send({ technicianId: technician.id });
    expect(assigned.status).toBe(200);

    const list = await request(app).get('/api/v1/installations').set('Cookie', technician.cookie);
    expect(list.status).toBe(200);
    expect(list.body.data.some((item: { id: string }) => item.id === installation.id)).toBe(true);

    const detail = await request(app)
      .get(`/api/v1/installations/${installation.id}`)
      .set('Cookie', technician.cookie);
    expect(detail.status).toBe(200);
  });

  it('deactivates, reactivates, and permanently deletes an installation with consistent side effects', async () => {
    const installation = await createInstallation(owner.cookie, { farmer: farmer.id, name: 'Lifecycle site' });
    const requestDoc = await request(app)
      .post('/api/v1/maintenance')
      .set('Cookie', farmer.cookie)
      .send({ installation: installation.id, title: 'Lifecycle maintenance', priority: 'HIGH' });
    expect(requestDoc.status).toBe(201);

    const deactivated = await request(app).post(`/api/v1/installations/${installation.id}/deactivate`).set('Cookie', owner.cookie);
    expect(deactivated.status).toBe(200);
    expect(deactivated.body.data.active).toBe(false);
    expect(deactivated.body.data.operationalStatus).toBe('INACTIVE');

    const detail = await request(app).get(`/api/v1/installations/${installation.id}`).set('Cookie', owner.cookie);
    expect(detail.status).toBe(200);
    expect(detail.body.data.sensors.every((sensor: { status: string }) => sensor.status === 'OFFLINE')).toBe(true);

    const maintenance = await request(app).get(`/api/v1/maintenance/${requestDoc.body.data.id}`).set('Cookie', owner.cookie);
    expect(maintenance.status).toBe(200);
    expect(maintenance.body.data.request.status).toBe('CANCELLED');

    const blockedCreate = await request(app)
      .post('/api/v1/maintenance')
      .set('Cookie', farmer.cookie)
      .send({ installation: installation.id, title: 'Should fail', priority: 'LOW' });
    expect(blockedCreate.status).toBe(400);

    const activated = await request(app).post(`/api/v1/installations/${installation.id}/activate`).set('Cookie', owner.cookie);
    expect(activated.status).toBe(200);
    expect(activated.body.data.active).toBe(true);
    expect(activated.body.data.operationalStatus).toBe('OPERATIONAL');

    const detailAfterActivate = await request(app).get(`/api/v1/installations/${installation.id}`).set('Cookie', owner.cookie);
    expect(detailAfterActivate.body.data.sensors.every((sensor: { status: string }) => sensor.status === 'ONLINE')).toBe(true);

    const outsiderDelete = await request(app).delete(`/api/v1/installations/${installation.id}/permanent`).set('Cookie', otherOwner.cookie);
    expect(outsiderDelete.status).toBe(403);

    const removed = await request(app).delete(`/api/v1/installations/${installation.id}/permanent`).set('Cookie', owner.cookie);
    expect(removed.status).toBe(200);
    expect(removed.body.data.deleted).toBe(true);

    const missing = await request(app).get(`/api/v1/installations/${installation.id}`).set('Cookie', owner.cookie);
    expect(missing.status).toBe(404);
  });

  it('validates the payload before creating an installation', async () => {
    const response = await request(app)
      .post('/api/v1/installations')
      .set('Cookie', owner.cookie)
      .send({ name: 'Broken', type: 'COLD_STORAGE', location: { village: 'Nowhere' } });

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.some((detail: { path: string }) => detail.path === 'location.latitude')).toBe(true);
  });
});
