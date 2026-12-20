"use client";

import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Socket } from "socket.io-client";
import { getSocket } from "@/lib/socket";
import { useAuth } from "@/lib/auth";
import { qk } from "@/lib/query-keys";
import type { Notification, ReadingsPayload } from "@/lib/types";

const SocketContext = createContext<Socket | null>(null);

export function SocketProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const socket = useMemo(() => (typeof window === "undefined" ? null : getSocket()), []);

  useEffect(() => {
    if (!socket) return;
    if (!user) {
      socket.disconnect();
      return;
    }
    if (!socket.connected) socket.connect();

    const onNotification = (notification: Notification) => {
      queryClient.invalidateQueries({ queryKey: qk.notificationsAll });
      queryClient.invalidateQueries({ queryKey: qk.unread });
      const variant =
        notification.severity === "CRITICAL"
          ? toast.error
          : notification.severity === "WARNING"
            ? toast.warning
            : notification.severity === "SUCCESS"
              ? toast.success
              : toast.info;
      variant(notification.title, { description: notification.message });
    };

    const onReadings = (payload: ReadingsPayload) => {
      queryClient.invalidateQueries({ queryKey: qk.dashboard });
      queryClient.invalidateQueries({ queryKey: qk.installation(payload.installationId) });
      queryClient.invalidateQueries({ queryKey: ["readings", payload.installationId] });
    };

    const onStatus = (payload: { installationId: string }) => {
      queryClient.invalidateQueries({ queryKey: qk.dashboard });
      queryClient.invalidateQueries({ queryKey: qk.alertsAll });
      queryClient.invalidateQueries({ queryKey: qk.installation(payload.installationId) });
    };

    const onAlert = () => {
      queryClient.invalidateQueries({ queryKey: qk.alertsAll });
      queryClient.invalidateQueries({ queryKey: qk.dashboard });
      queryClient.invalidateQueries({ queryKey: qk.notificationsAll });
    };

    const onMaintenance = () => {
      queryClient.invalidateQueries({ queryKey: qk.maintenanceAll });
      queryClient.invalidateQueries({ queryKey: qk.dashboard });
      queryClient.invalidateQueries({ queryKey: qk.schedules() });
    };

    const onFinance = (payload?: { loanId?: string }) => {
      queryClient.invalidateQueries({ queryKey: qk.loansAll });
      queryClient.invalidateQueries({ queryKey: qk.plans });
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      queryClient.invalidateQueries({ queryKey: qk.subsidies });
      queryClient.invalidateQueries({ queryKey: qk.dashboard });
      queryClient.invalidateQueries({ queryKey: qk.notificationsAll });
      queryClient.invalidateQueries({ queryKey: qk.unread });
      if (payload?.loanId) queryClient.invalidateQueries({ queryKey: qk.loan(payload.loanId) });
    };

    socket.on("notification:new", onNotification);
    socket.on("readings:new", onReadings);
    socket.on("installation:status", onStatus);
    socket.on("alert:new", onAlert);
    socket.on("alert:updated", onAlert);
    socket.on("alert:resolved", onAlert);
    socket.on("alert:escalated", onAlert);
    socket.on("maintenance:new", onMaintenance);
    socket.on("maintenance:updated", onMaintenance);
    socket.on("maintenance:assigned", onMaintenance);
    socket.on("finance:updated", onFinance);

    return () => {
      socket.off("notification:new", onNotification);
      socket.off("readings:new", onReadings);
      socket.off("installation:status", onStatus);
      socket.off("alert:new", onAlert);
      socket.off("alert:updated", onAlert);
      socket.off("alert:resolved", onAlert);
      socket.off("alert:escalated", onAlert);
      socket.off("maintenance:new", onMaintenance);
      socket.off("maintenance:updated", onMaintenance);
      socket.off("maintenance:assigned", onMaintenance);
      socket.off("finance:updated", onFinance);
    };
  }, [socket, user, queryClient]);

  return <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>;
}

export function useSocket(): Socket | null {
  return useContext(SocketContext);
}
