"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { authApi, type Role, type Session, type User } from "@/lib/api";

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string, role: Role) => Promise<void>;
  logout: () => void;
  saveSession: (session: Session) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const homeFor = (role: Role) =>
  role === "counselor" ? "/counselor/dashboard" : "/dashboard";

const readStoredUser = (): User | null => {
  const stored = localStorage.getItem("user");
  return stored && localStorage.getItem("token") ? JSON.parse(stored) : null;
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    setUser(readStoredUser());
    setIsLoading(false);
  }, []);

  const saveSession = useCallback((session: Session) => {
    localStorage.setItem("token", session.token);
    localStorage.setItem("user", JSON.stringify(session.user));
    setUser(session.user);
  }, []);

  const login = useCallback(
    async (username: string, password: string) => {
      const session = await authApi.login(username, password);
      saveSession(session);
      router.push(homeFor(session.user.role));
    },
    [router, saveSession]
  );

  const register = useCallback(
    async (username: string, password: string, role: Role) => {
      const session = await authApi.register(username, password, role);
      saveSession(session);
      router.push(
        role === "counselor" ? "/counselor/verification" : homeFor(role)
      );
    },
    [router, saveSession]
  );

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    router.push("/");
  }, [router]);

  const value = useMemo(
    () => ({ user, isLoading, login, register, logout, saveSession }),
    [user, isLoading, login, register, logout, saveSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
