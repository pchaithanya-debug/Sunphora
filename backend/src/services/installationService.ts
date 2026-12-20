import type { Request } from 'express';
import { Types } from 'mongoose';
import { InstallationModel, type Installation, type InstallationDoc } from '../models/Installation';
import { SensorModel } from '../models/Sensor';
import { SensorReadingModel } from '../models/SensorReading';
import { AlertModel } from '../models/Alert';
import { EquipmentHealthModel } from '../models/EquipmentHealth';
import { MaintenanceRequestModel } from '../models/MaintenanceRequest';
import { MaintenanceRecordModel } from '../models/MaintenanceRecord';
import { TechnicianAssignmentModel } from '../models/TechnicianAssignment';
import { ServiceScheduleModel } from '../models/ServiceSchedule';
import { SimulationScenarioModel } from '../models/SimulationScenario';
import { LoanApplicationModel } from '../models/LoanApplication';
import { UserModel } from '../models/User';
import { AppError, forbidden, notFound } from '../utils/AppError';
import type { UserRole } from '../constants';
import { DEFAULT_THRESHOLDS, type InstallationType } from '../constants';
import { INSTALLATION_CODE_PREFIX, makeCode } from '../utils/ids';
import { auditService } from './auditService';
import { notificationService } from './notificationService';
import { sensorService } from './sensorService';
import { parsePagination, parseSort } from '../utils/pagination';
import { buildPaginationMeta } from '../utils/response';

export interface Actor {
  id: string;
  role: UserRole;
  name?: string;
  email?: string;
}

const READ_ALL_ROLES: UserRole[] = ['SUPER_ADMIN', 'FINANCE'];

export const installationService = {
  async scopeFilter(actor: Actor): Promise<Record<string, unknown>> {
    if (READ_ALL_ROLES.includes(actor.role)) return {};
    if (actor.role === 'OWNER') return { owner: new Types.ObjectId(actor.id) };
    if (actor.role === 'FARMER') return { farmer: new Types.ObjectId(actor.id) };
    const taskIds = await MaintenanceRequestModel.find({ assignedTechnician: actor.id })
      .distinct('installation');
    return { _id: { $in: taskIds } };
  },

  async canRead(actor: Actor, installation: Pick<Installation, 'owner' | 'farmer'> & { _id: unknown }): Promise<boolean> {
    if (READ_ALL_ROLES.includes(actor.role)) return true;
    const ownerId = String(installation.owner);
    const farmerId = installation.farmer ? String(installation.farmer) : null;
    if (actor.role === 'OWNER') return ownerId === actor.id;
    if (actor.role === 'FARMER') return farmerId === actor.id;
    if (actor.role === 'TECHNICIAN') {
      return Boolean(
        await MaintenanceRequestModel.exists({ installation: installation._id, assignedTechnician: actor.id }),
      );
    }
    return false;
  },

  async assertRead(actor: Actor, installationId: string): Promise<InstallationDoc> {
    const installation = await InstallationModel.findById(installationId);
    if (!installation) throw notFound('Installation not found');
    const allowed = await this.canRead(actor, installation);
    if (!allowed) throw forbidden('You do not have access to this installation');
    return installation;
  },

  async canManage(actor: Actor, installation: Pick<Installation, 'owner'>): Promise<boolean> {
    if (actor.role === 'SUPER_ADMIN') return true;
    if (actor.role === 'OWNER') return String(installation.owner) === actor.id;
    return false;
  },

  async assertManage(actor: Actor, installation: Installation): Promise<void> {
    if (!(await this.canManage(actor, installation))) {
      throw forbidden('You are not allowed to manage this installation');
    }
  },

  async list(actor: Actor, query: Record<string, unknown>) {
    const { page, limit, skip } = parsePagination(query);
    const scope = await this.scopeFilter(actor);
    const filter: Record<string, unknown> = { ...scope };
    if (query.type) filter.type = query.type;
    if (query.status) filter.operationalStatus = query.status;
    if (query.district) filter['location.district'] = { $regex: String(query.district), $options: 'i' };
    if (query.state) filter['location.state'] = { $regex: String(query.state), $options: 'i' };
    if (READ_ALL_ROLES.includes(actor.role)) {
      if (query.owner) filter.owner = new Types.ObjectId(String(query.owner));
      if (query.farmer) filter.farmer = new Types.ObjectId(String(query.farmer));
    } else if (actor.role === 'OWNER' && query.farmer) {
      filter.farmer = new Types.ObjectId(String(query.farmer));
    }
    if (query.active !== undefined) filter.active = query.active === 'true';
    if (query.search) {
      const term = String(query.search).trim();
      filter.$or = [
        { name: { $regex: term, $options: 'i' } },
        { code: { $regex: term, $options: 'i' } },
        { 'location.village': { $regex: term, $options: 'i' } },
        { 'location.district': { $regex: term, $options: 'i' } },
      ];
    }
    const sort = parseSort(query.sort, ['createdAt', 'name', 'code', 'operationalStatus', 'installedAt', 'capacityKwp'], '-createdAt');
    const [items, total] = await Promise.all([
      InstallationModel.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('owner', 'name email phone')
        .populate('farmer', 'name email phone'),
      InstallationModel.countDocuments(filter),
    ]);
    return { items, meta: buildPaginationMeta(page, limit, total) };
  },

  async getById(actor: Actor, id: string) {
    const installation = await this.assertRead(actor, id);
    await installation.populate([
      { path: 'owner', select: 'name email phone role' },
      { path: 'farmer', select: 'name email phone role' },
    ]);
    const [sensors, health, openAlerts, schedules, latestReadings] = await Promise.all([
      sensorService.list(id),
      EquipmentHealthModel.findOne({ installation: id }).sort({ calculatedAt: -1 }).lean(),
      AlertModel.find({ installation: id, status: { $in: ['OPEN', 'ACKNOWLEDGED'] } }).sort({ firstSeenAt: -1 }).lean(),
      ServiceScheduleModel.find({ installation: id, active: true }).lean(),
      sensorService.latestByType(id),
    ]);
    return {
      installation: installation.toJSON(),
      sensors: sensors.map((s) => s.toJSON()),
      health,
      openAlerts,
      schedules: schedules.map((schedule) => ({ ...schedule, id: String(schedule._id) })),
      latestReadings,
    };
  },

  async create(
    actor: Actor,
    input: {
      name: string;
      type: InstallationType;
      owner?: string;
      farmer?: string;
      location: Record<string, unknown>;
      installedAt?: string;
      manufacturer?: string;
      capacityKwp?: number;
      warranty?: Record<string, unknown>;
      coldStorage?: Record<string, unknown>;
      waterPump?: Record<string, unknown>;
      thresholds?: Record<string, number>;
      notes?: string;
    },
    req?: Request,
  ) {
    if (!['SUPER_ADMIN', 'OWNER'].includes(actor.role)) {
      throw forbidden('Only administrators and infrastructure owners can register installations');
    }
    let ownerId = actor.id;
    if (input.owner && input.owner !== actor.id) {
      if (actor.role !== 'SUPER_ADMIN') throw forbidden('Only administrators can assign a different owner');
      const owner = await UserModel.findById(input.owner).lean();
      if (!owner || !['OWNER', 'FARMER', 'SUPER_ADMIN'].includes(owner.role)) {
        throw new AppError(400, 'INVALID_OWNER', 'Owner must be an existing owner or farmer account');
      }
      ownerId = input.owner;
    }
    if (input.farmer) {
      const farmer = await UserModel.findById(input.farmer).lean();
      if (!farmer || farmer.role !== 'FARMER') {
        throw new AppError(400, 'INVALID_FARMER', 'Assigned farmer must be an existing farmer account');
      }
    }

    const defaults = DEFAULT_THRESHOLDS[input.type];
    const thresholds = { ...defaults, ...(input.thresholds ?? {}) };
    if (input.type === 'COLD_STORAGE' && input.coldStorage) {
      if (input.coldStorage.minTemperature !== undefined) thresholds.minTemperature = Number(input.coldStorage.minTemperature);
      if (input.coldStorage.maxTemperature !== undefined) thresholds.maxTemperature = Number(input.coldStorage.maxTemperature);
      if (input.coldStorage.minHumidity !== undefined) thresholds.minHumidity = Number(input.coldStorage.minHumidity);
      if (input.coldStorage.maxHumidity !== undefined) thresholds.maxHumidity = Number(input.coldStorage.maxHumidity);
    }
    if (input.type === 'WATER_PUMP' && input.waterPump?.ratedFlowLpm) {
      thresholds.minFlowLpm = thresholds.minFlowLpm || Math.round(Number(input.waterPump.ratedFlowLpm) * 0.4);
    }

    const installation = await InstallationModel.create({
      code: makeCode(INSTALLATION_CODE_PREFIX[input.type]),
      name: input.name,
      type: input.type,
      owner: ownerId,
      farmer: input.farmer,
      location: input.location,
      installedAt: input.installedAt ?? new Date(),
      manufacturer: input.manufacturer,
      capacityKwp: input.capacityKwp,
      warranty: input.warranty,
      coldStorage: input.type === 'COLD_STORAGE' ? input.coldStorage : undefined,
      waterPump: input.type === 'WATER_PUMP' ? input.waterPump : undefined,
      thresholds,
      notes: input.notes,
      simulation: { enabled: true, scenario: 'NORMAL', intervalMs: 15000, seed: Math.floor(Math.random() * 10000) },
      operationalStatus: 'OPERATIONAL',
    });

    await sensorService.provisionSensors({
      _id: installation._id,
      code: installation.code,
      type: installation.type as InstallationType,
    });

    const now = new Date();
    if (input.type === 'COLD_STORAGE') {
      const lastServicedAt = (input.installedAt ? new Date(input.installedAt) : now);
      const nextDueDate = new Date(lastServicedAt.getTime() + 90 * 24 * 60 * 60 * 1000);
      await ServiceScheduleModel.create({
        installation: installation._id,
        name: 'Quarterly preventive service',
        basis: 'DATE',
        intervalDays: 90,
        lastServicedAt,
        nextDueDate,
        active: true,
        autoCreateRequest: true,
      });
    } else {
      const intervalHours = Number(input.waterPump?.serviceIntervalHours ?? 500);
      const currentHours = Number(installation.waterPump?.totalOperatingHours ?? 0);
      await ServiceScheduleModel.create({
        installation: installation._id,
        name: 'Operating-hour service',
        basis: 'OPERATING_HOURS',
        intervalHours,
        lastServiceHours: currentHours,
        nextDueHours: currentHours + intervalHours,
        active: true,
        autoCreateRequest: true,
      });
    }

    await auditService.log({
      req,
      action: 'INSTALLATION_REGISTERED',
      entityType: 'Installation',
      entityId: String(installation._id),
      changes: { code: installation.code, name: installation.name, type: installation.type },
    });

    await notificationService.notifyUsers([ownerId, input.farmer], {
      category: 'SYSTEM',
      severity: 'SUCCESS',
      title: 'Installation registered',
      message: `${installation.name} (${installation.code}) is now being monitored.`,
      link: `/installations/${String(installation._id)}`,
    });

    return installation;
  },

  async update(
    actor: Actor,
    id: string,
    input: Record<string, unknown>,
    req?: Request,
  ) {
    const installation = await this.assertRead(actor, id);
    await this.assertManage(actor, installation);
    const changes: Record<string, unknown> = {};

    if (typeof input.name === 'string' && input.name !== installation.name) {
      installation.name = input.name;
      changes.name = input.name;
    }
    if (input.farmer !== undefined) {
      if (input.farmer) {
        const farmer = await UserModel.findById(String(input.farmer)).lean();
        if (!farmer || farmer.role !== 'FARMER') throw new AppError(400, 'INVALID_FARMER', 'Assigned farmer must be a farmer account');
      }
      installation.farmer = input.farmer ? new Types.ObjectId(String(input.farmer)) : undefined;
      changes.farmer = input.farmer;
    }
    if (input.owner !== undefined && actor.role === 'SUPER_ADMIN') {
      const owner = await UserModel.findById(String(input.owner)).lean();
      if (!owner || !['OWNER', 'FARMER', 'SUPER_ADMIN'].includes(owner.role)) {
        throw new AppError(400, 'INVALID_OWNER', 'Owner must be an existing owner or farmer account');
      }
      installation.owner = new Types.ObjectId(String(input.owner));
      changes.owner = input.owner;
    }
    if (input.location && typeof input.location === 'object') {
      installation.location = { ...installation.location, ...(input.location as Record<string, unknown>) } as never;
    }
    if (input.manufacturer !== undefined) installation.manufacturer = String(input.manufacturer);
    if (input.capacityKwp !== undefined) installation.capacityKwp = Number(input.capacityKwp);
    if (input.notes !== undefined) installation.notes = String(input.notes);
    if (input.warranty && typeof input.warranty === 'object') {
      installation.warranty = { ...(installation.warranty ?? {}), ...(input.warranty as Record<string, unknown>) } as never;
    }
    if (installation.type === 'COLD_STORAGE' && input.coldStorage && typeof input.coldStorage === 'object') {
      installation.coldStorage = {
        ...(installation.coldStorage ?? {}),
        ...(input.coldStorage as Record<string, unknown>),
      } as never;
    }
    if (installation.type === 'WATER_PUMP' && input.waterPump && typeof input.waterPump === 'object') {
      installation.waterPump = {
        ...(installation.waterPump ?? {}),
        ...(input.waterPump as Record<string, unknown>),
      } as never;
    }
    if (input.thresholds && typeof input.thresholds === 'object') {
      installation.thresholds = {
        ...(installation.thresholds ?? {}),
        ...(input.thresholds as Record<string, unknown>),
      } as never;
      changes.thresholds = input.thresholds;
    }
    if (typeof input.simulationEnabled === 'boolean') {
      installation.simulation.enabled = input.simulationEnabled;
      changes.simulationEnabled = input.simulationEnabled;
    }
    if (typeof input.simulationScenario === 'string') {
      installation.simulation.scenario = input.simulationScenario as never;
      await SimulationScenarioModel.create({
        installation: installation._id,
        scenario: input.simulationScenario,
        active: true,
        startedBy: actor.id,
        note: 'Scenario changed via installation settings',
      });
      changes.simulationScenario = input.simulationScenario;
    }
    if (typeof input.active === 'boolean') {
      installation.active = input.active;
      installation.operationalStatus = input.active ? 'OPERATIONAL' : 'INACTIVE';
      changes.active = input.active;
    }
    if (typeof input.operationalStatus === 'string' && actor.role === 'SUPER_ADMIN' && input.active === undefined) {
      installation.operationalStatus = input.operationalStatus as never;
      changes.operationalStatus = input.operationalStatus;
    }

    await installation.save();
    await auditService.log({
      req,
      action: 'INSTALLATION_UPDATED',
      entityType: 'Installation',
      entityId: id,
      changes,
    });
    return installation;
  },

  async deactivate(actor: Actor, id: string, req?: Request) {
    const installation = await this.assertRead(actor, id);
    await this.assertManage(actor, installation);
    if (!installation.active) return installation;
    installation.active = false;
    installation.operationalStatus = 'INACTIVE';
    await installation.save();
    const now = new Date();
    await Promise.all([
      SensorModel.updateMany({ installation: id }, { $set: { status: 'OFFLINE' } }),
      AlertModel.updateMany(
        { installation: id, status: { $in: ['OPEN', 'ACKNOWLEDGED'] } },
        { $set: { status: 'RESOLVED', resolvedAt: now, resolvedBy: new Types.ObjectId(actor.id) } },
      ),
      MaintenanceRequestModel.updateMany(
        { installation: id, status: { $in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS'] } },
        {
          $set: { status: 'CANCELLED', cancelReason: 'Installation deactivated', cancelledBy: new Types.ObjectId(actor.id) },
          $push: { timeline: { status: 'CANCELLED', at: now, by: new Types.ObjectId(actor.id), note: 'Installation deactivated' } },
        },
      ),
    ]);
    await auditService.log({
      req,
      action: 'INSTALLATION_DEACTIVATED',
      entityType: 'Installation',
      entityId: id,
      changes: { active: false },
    });
    return installation;
  },

  async activate(actor: Actor, id: string, req?: Request) {
    const installation = await this.assertRead(actor, id);
    await this.assertManage(actor, installation);
    if (installation.active) return installation;
    installation.active = true;
    installation.operationalStatus = 'OPERATIONAL';
    await installation.save();
    await SensorModel.updateMany({ installation: id, status: 'OFFLINE' }, { $set: { status: 'ONLINE' } });
    await auditService.log({
      req,
      action: 'INSTALLATION_ACTIVATED',
      entityType: 'Installation',
      entityId: id,
      changes: { active: true },
    });
    return installation;
  },

  async remove(actor: Actor, id: string, req?: Request) {
    const installation = await this.assertRead(actor, id);
    await this.assertManage(actor, installation);
    const loan = await LoanApplicationModel.exists({ installation: id });
    if (loan) {
      throw new AppError(409, 'INSTALLATION_HAS_LOANS', 'This installation has financing records. Deactivate it instead of deleting it.');
    }
    const requestIds = await MaintenanceRequestModel.find({ installation: id }).distinct('_id');
    await Promise.all([
      SensorReadingModel.deleteMany({ installation: id }),
      AlertModel.deleteMany({ installation: id }),
      EquipmentHealthModel.deleteMany({ installation: id }),
      ServiceScheduleModel.deleteMany({ installation: id }),
      SimulationScenarioModel.deleteMany({ installation: id }),
      TechnicianAssignmentModel.deleteMany({ request: { $in: requestIds } }),
      MaintenanceRecordModel.deleteMany({ request: { $in: requestIds } }),
      MaintenanceRequestModel.deleteMany({ installation: id }),
      SensorModel.deleteMany({ installation: id }),
    ]);
    await installation.deleteOne();
    await auditService.log({
      req,
      action: 'INSTALLATION_DELETED',
      entityType: 'Installation',
      entityId: id,
      changes: { code: installation.code, name: installation.name },
    });
    return { id, deleted: true };
  },

  async assignUsers(actor: Actor, id: string, input: { owner?: string; farmer?: string }, req?: Request) {
    const installation = await this.assertRead(actor, id);
    if (actor.role !== 'SUPER_ADMIN' && String(installation.owner) !== actor.id) {
      throw forbidden('Only the owner or an administrator can assign users');
    }
    if (input.owner) {
      const owner = await UserModel.findById(input.owner).lean();
      if (!owner || !['OWNER', 'FARMER', 'SUPER_ADMIN'].includes(owner.role)) {
        throw new AppError(400, 'INVALID_OWNER', 'Owner must be an existing owner or farmer account');
      }
      installation.owner = new Types.ObjectId(input.owner);
    }
    if (input.farmer !== undefined) {
      if (input.farmer) {
        const farmer = await UserModel.findById(input.farmer).lean();
        if (!farmer || farmer.role !== 'FARMER') throw new AppError(400, 'INVALID_FARMER', 'Assigned farmer must be a farmer account');
      }
      installation.farmer = input.farmer ? new Types.ObjectId(input.farmer) : undefined;
    }
    await installation.save();
    await auditService.log({
      req,
      action: 'INSTALLATION_USERS_ASSIGNED',
      entityType: 'Installation',
      entityId: id,
      changes: input,
    });
    return installation;
  },

};
