import type { Request } from 'express';
import { Types } from 'mongoose';
import { UserModel } from '../models/User';
import { InstallationModel } from '../models/Installation';
import { MaintenanceRequestModel } from '../models/MaintenanceRequest';
import { AppError, forbidden, notFound } from '../utils/AppError';
import type { UserRole } from '../constants';
import { parsePagination, parseSort } from '../utils/pagination';
import { buildPaginationMeta } from '../utils/response';
import { auditService } from './auditService';
import { toSafeUser, type SafeUser } from './authService';
import type { Actor } from './installationService';

const SORTABLE = ['createdAt', 'name', 'email', 'role', 'active', 'lastLoginAt'];

function toDirectoryUser(user: Parameters<typeof toSafeUser>[0], actor: Actor): SafeUser {
  const safe = toSafeUser(user);
  if (actor.role === 'SUPER_ADMIN' || safe.id === actor.id) return safe;
  return { ...safe, phone: undefined, address: undefined };
}

async function visibleUserIds(actor: Actor): Promise<string[] | null> {
  if (actor.role === 'SUPER_ADMIN' || actor.role === 'FINANCE') return null;
  const ids = new Set<string>([actor.id]);
  let installationFilter: Record<string, unknown>;
  if (actor.role === 'OWNER') {
    installationFilter = { owner: new Types.ObjectId(actor.id) };
  } else if (actor.role === 'FARMER') {
    installationFilter = { farmer: new Types.ObjectId(actor.id) };
  } else {
    const taskIds = await MaintenanceRequestModel.find({ assignedTechnician: actor.id }).distinct('installation');
    installationFilter = { _id: { $in: taskIds } };
  }
  const installations = await InstallationModel.find(installationFilter).select('owner farmer').lean();
  const installationIds: Types.ObjectId[] = [];
  for (const installation of installations) {
    installationIds.push(installation._id);
    if (installation.owner) ids.add(String(installation.owner));
    if (installation.farmer) ids.add(String(installation.farmer));
  }
  if (installationIds.length) {
    const technicianIds = await MaintenanceRequestModel.find({
      installation: { $in: installationIds },
      assignedTechnician: { $exists: true, $ne: null },
    }).distinct('assignedTechnician');
    technicianIds.forEach((id) => ids.add(String(id)));
  }
  return [...ids];
}

export const userService = {
  async list(query: Record<string, unknown>, actor: Actor) {
    const { page, limit, skip } = parsePagination(query);
    const filter: Record<string, unknown> = {};
    const visibleIds = await visibleUserIds(actor);
    if (visibleIds) filter._id = { $in: visibleIds.map((id) => new Types.ObjectId(id)) };
    if (query.role) filter.role = query.role;
    if (query.active !== undefined) filter.active = query.active === 'true';
    if (query.search) {
      const term = String(query.search).trim();
      filter.$or = [
        { name: { $regex: term, $options: 'i' } },
        { email: { $regex: term, $options: 'i' } },
        { phone: { $regex: term, $options: 'i' } },
      ];
    }
    const sort = parseSort(query.sort, SORTABLE);
    const [items, total] = await Promise.all([
      UserModel.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      UserModel.countDocuments(filter),
    ]);
    return {
      items: items.map((u) => toDirectoryUser(u as never, actor)),
      meta: buildPaginationMeta(page, limit, total),
    };
  },

  async options(roles: UserRole[], search?: string, actor?: Actor) {
    const filter: Record<string, unknown> = { active: true, role: { $in: roles } };
    if (actor) {
      const visibleIds = await visibleUserIds(actor);
      if (visibleIds) filter._id = { $in: visibleIds.map((id) => new Types.ObjectId(id)) };
    }
    if (search) {
      filter.$or = [
        { name: { $regex: String(search), $options: 'i' } },
        { email: { $regex: String(search), $options: 'i' } },
      ];
    }
    const users = await UserModel.find(filter).select('name email role active').sort({ name: 1 }).limit(200).lean();
    return users.map((u) => toSafeUser(u as never));
  },

  async getById(id: string, actor: Actor) {
    const user = await UserModel.findById(id).lean();
    if (!user) throw notFound('User not found');
    const visibleIds = await visibleUserIds(actor);
    if (visibleIds && !visibleIds.includes(id)) throw forbidden('You do not have access to this user');
    return toDirectoryUser(user as never, actor);
  },

  async create(
    input: {
      name: string;
      email: string;
      password: string;
      role: UserRole;
      phone?: string;
      address?: Record<string, string>;
    },
    req?: Request,
  ) {
    const existing = await UserModel.findOne({ email: input.email }).lean();
    if (existing) throw new AppError(409, 'DUPLICATE_EMAIL', 'An account with this email already exists');
    const user = await UserModel.create({
      name: input.name,
      email: input.email,
      passwordHash: input.password,
      role: input.role,
      phone: input.phone,
      address: input.address,
    });
    await auditService.log({
      req,
      action: 'USER_CREATED',
      entityType: 'User',
      entityId: String(user._id),
      changes: { email: user.email, role: user.role },
    });
    return toSafeUser(user as never);
  },

  async update(
    id: string,
    input: { name?: string; phone?: string; role?: UserRole; active?: boolean; address?: Record<string, string> },
    req?: Request,
  ) {
    const user = await UserModel.findById(id);
    if (!user) throw notFound('User not found');
    const changes: Record<string, unknown> = {};
    if (input.name !== undefined && input.name !== user.name) {
      user.name = input.name;
      changes.name = input.name;
    }
    if (input.phone !== undefined) user.phone = input.phone;
    if (input.role !== undefined && input.role !== user.role) {
      changes.role = { from: user.role, to: input.role };
      user.role = input.role;
    }
    if (input.active !== undefined && input.active !== user.active) {
      changes.active = { from: user.active, to: input.active };
      user.active = input.active;
    }
    if (input.address !== undefined) user.address = { ...(user.address ?? {}), ...input.address };
    await user.save();
    await auditService.log({
      req,
      action: input.role && changes.role ? 'USER_ROLE_CHANGED' : 'USER_UPDATED',
      entityType: 'User',
      entityId: id,
      changes,
    });
    return toSafeUser(user as never);
  },

  async resetPassword(id: string, password: string, req?: Request) {
    const user = await UserModel.findById(id);
    if (!user) throw notFound('User not found');
    user.passwordHash = password;
    await user.save();
    await auditService.log({ req, action: 'USER_PASSWORD_RESET', entityType: 'User', entityId: id });
  },

  async assertExists(id: string, role?: UserRole) {
    const user = await UserModel.findById(id).lean();
    if (!user) throw new AppError(400, 'INVALID_USER', 'Referenced user does not exist');
    if (role && user.role !== role) {
      throw new AppError(400, 'INVALID_USER_ROLE', `User ${user.name} is not a ${role}`);
    }
    return user;
  },

  async techniciansAndFarmers() {
    return this.options(['TECHNICIAN', 'FARMER'] as UserRole[]);
  },

  async scopedInstallationIds(userId: string): Promise<string[]> {
    const [owned, assignedTasks] = await Promise.all([
      InstallationModel.find({ $or: [{ owner: userId }, { farmer: userId }] }).select('_id').lean(),
      MaintenanceRequestModel.find({ assignedTechnician: userId }).select('installation').lean(),
    ]);
    const ids = new Set<string>();
    owned.forEach((i) => ids.add(String(i._id)));
    assignedTasks.forEach((m) => ids.add(String(m.installation)));
    return [...ids];
  },
};
