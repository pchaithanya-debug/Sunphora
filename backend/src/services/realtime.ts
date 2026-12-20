import type { Server } from 'socket.io';
import type { UserRole } from '../constants';

let io: Server | null = null;

export function setRealtimeServer(server: Server): void {
  io = server;
}

export function isRealtimeReady(): boolean {
  return io !== null;
}

export function emitToRoom(room: string, event: string, payload: unknown): void {
  try {
    io?.to(room).emit(event, payload);
  } catch {
    /* realtime is best-effort */
  }
}

export function emitToUser(userId: string, event: string, payload: unknown): void {
  emitToRoom(`user:${userId}`, event, payload);
}

export function emitToInstallation(installationId: string, event: string, payload: unknown): void {
  emitToRoom(`installation:${installationId}`, event, payload);
  emitToRoom('role:SUPER_ADMIN', event, payload);
  emitToRoom('role:FINANCE', event, payload);
}

export function emitToRole(role: UserRole, event: string, payload: unknown): void {
  emitToRoom(`role:${role}`, event, payload);
}

export function broadcast(event: string, payload: unknown): void {
  try {
    io?.emit(event, payload);
  } catch {
    /* noop */
  }
}
