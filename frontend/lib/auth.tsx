"use client";

import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { api, isApiError } from "./api";
import { qk } from "./query-keys";
import type { Role, User } from "./types";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  role: Role | null;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    role?: "FARMER" | "OWNER";
    address?: { village?: string; district?: string; state?: string };
  }) => Promise<User>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const PUBLIC_ROUTES = ["/", "/about", "/services", "/blog", "/careers", "/contact", "/clients-partners", "/testimonials", "/faqs", "/privacy-policy", "/terms-of-service", "/login", "/register"];

function isPublicRoute(pathname: string) {
  return PUBLIC_ROUTES.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();

  const session = useQuery({
    queryKey: qk.session,
    queryFn: async (): Promise<User | null> => {
      try {
        return await api.get<User>("/auth/me");
      } catch (error) {
        if (isApiError(error) && error.status === 401) return null;
        throw error;
      }
    },
    staleTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false,
    enabled: !isPublicRoute(pathname),
  });

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await api.login(email, password);
      queryClient.setQueryData(qk.session, result.data.user);
      router.replace("/dashboard");
      router.refresh();
      return result.data.user;
    },
    [queryClient, router],
  );

  const register = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      phone?: string;
      role?: "FARMER" | "OWNER";
      address?: { village?: string; district?: string; state?: string };
    }) => {
      const result = await api.register(payload);
      queryClient.setQueryData(qk.session, result.data.user);
      router.replace("/dashboard");
      router.refresh();
      return result.data.user;
    },
    [queryClient, router],
  );

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout", undefined, { skipAuthRefresh: true });
    } catch {}
    try {
      await fetch("/api/logout", { method: "POST", credentials: "include" });
    } catch {}
    queryClient.clear();
    router.replace("/login");
    router.refresh();
  }, [queryClient, router]);

  const refreshSession = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: qk.session });
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session.data ?? null,
      isLoading: session.isPending,
      isAuthenticated: Boolean(session.data),
      role: session.data?.role ?? null,
      login,
      register,
      logout,
      refreshSession,
    }),
    [session.data, session.isPending, login, register, logout, refreshSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
