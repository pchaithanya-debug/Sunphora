import { z } from 'zod';
import { USER_ROLES } from '../constants';
import { objectId, paginationQuery } from './common';

export const listUsersQuery = paginationQuery.extend({
  role: z.enum(USER_ROLES).optional(),
  active: z.enum(['true', 'false']).optional(),
});

export const userOptionsQuery = z.object({
  roles: z.string().trim().max(120).optional(),
  search: z.string().trim().max(120).optional(),
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(128),
  role: z.enum(USER_ROLES),
  phone: z.string().trim().max(20).optional(),
  address: z
    .object({
      village: z.string().trim().max(100).optional(),
      district: z.string().trim().max(100).optional(),
      state: z.string().trim().max(100).optional(),
    })
    .optional(),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(20).optional(),
  role: z.enum(USER_ROLES).optional(),
  active: z.boolean().optional(),
  address: z
    .object({
      village: z.string().trim().max(100).optional(),
      district: z.string().trim().max(100).optional(),
      state: z.string().trim().max(100).optional(),
    })
    .optional(),
});

export const resetPasswordSchema = z.object({
  password: z.string().min(8).max(128),
});

export const userIdParams = z.object({ id: objectId });
