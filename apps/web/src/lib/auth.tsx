import type { LoginInput, RegisterInput, UserSummary } from '@influence-ai/shared';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { ApiClientError, fetchMe, loginUser, logoutUser, registerUser, setCsrfToken } from './api';

interface AuthContextValue {
  readonly user: UserSummary | null;
  readonly brandIds: readonly string[];
  readonly loading: boolean;
  readonly authAvailable: boolean;
  readonly refreshMe: () => Promise<void>;
  readonly login: (input: LoginInput) => Promise<UserSummary>;
  readonly register: (input: RegisterInput) => Promise<UserSummary>;
  readonly logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { readonly children: ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [brandIds, setBrandIds] = useState<readonly string[]>([]);
  const [loading, setLoading] = useState(true);
  const [authAvailable, setAuthAvailable] = useState(true);

  const refreshMe = useCallback(async () => {
    try {
      const res = await fetchMe();
      setUser(res.data.user);
      setBrandIds(res.data.brandIds);
      setCsrfToken(res.data.csrfToken);
      setAuthAvailable(true);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        setUser(null);
        setBrandIds([]);
        setCsrfToken(null);
        setAuthAvailable(true);
      } else if (err instanceof ApiClientError && err.status === 503) {
        setUser(null);
        setBrandIds([]);
        setAuthAvailable(false);
      } else {
        setUser(null);
        setBrandIds([]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshMe();
  }, [refreshMe]);

  const login = useCallback(async (input: LoginInput) => {
    const res = await loginUser(input);
    setUser(res.data.user);
    setBrandIds(res.data.brandIds);
    setCsrfToken(res.data.csrfToken);
    setAuthAvailable(true);
    return res.data.user;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const res = await registerUser(input);
    setUser(res.data.user);
    setBrandIds(res.data.brandIds);
    setCsrfToken(res.data.csrfToken);
    setAuthAvailable(true);
    return res.data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } finally {
      setUser(null);
      setBrandIds([]);
      setCsrfToken(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, brandIds, loading, authAvailable, refreshMe, login, register, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
