import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import * as authApi from '../api/auth';
import { getToken, setToken, setUnauthorizedHandler } from '../api/client';
import type { AuthResponse, LoginRequest, RegisterRequest, UserResponse } from '../api/types';
import { AuthContext } from './AuthContext';
import type { AuthContextValue } from './AuthContext';

const USER_KEY = 'outreach.user';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserResponse | null>(() =>
    getToken() ? readStoredUser() : null,
  );

  const logout = useCallback(() => {
    setToken(null);
    storeUser(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const completeSignIn = useCallback((response: AuthResponse) => {
    if (!response.token || !response.user) {
      throw new Error('The server did not return a session. Please try signing in.');
    }
    setToken(response.token);
    storeUser(response.user);
    setUser(response.user);
  }, []);

  const login = useCallback(
    async (request: LoginRequest) => completeSignIn(await authApi.login(request)),
    [completeSignIn],
  );

  const register = useCallback(
    async (request: RegisterRequest) => completeSignIn(await authApi.register(request)),
    [completeSignIn],
  );

  const value = useMemo<AuthContextValue>(
    () => ({ user, isAuthenticated: user !== null, login, register, logout }),
    [user, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function readStoredUser(): UserResponse | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as UserResponse) : null;
  } catch {
    return null;
  }
}

function storeUser(user: UserResponse | null): void {
  try {
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
  } catch {
    // ignore
  }
}
