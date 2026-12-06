import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '@/services/api';
import type { User } from '@/types';

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  register: (payload: {
    email: string;
    username: string;
    full_name: string;
    password: string;
  }) => Promise<void>;
  logout: () => void;
  hasPermission: (code: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('dca_access_token');
    if (!token) {
      setIsLoading(false);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => setUser(res.data.user))
      .catch(() => {
        localStorage.removeItem('dca_access_token');
        localStorage.removeItem('dca_refresh_token');
      })
      .finally(() => setIsLoading(false));
  }, []);

  const login = async (identifier: string, password: string) => {
    const res = await api.post('/auth/login', { identifier, password });
    localStorage.setItem('dca_access_token', res.data.access_token);
    localStorage.setItem('dca_refresh_token', res.data.refresh_token);
    setUser(res.data.user);
  };

  const register = async (payload: {
    email: string;
    username: string;
    full_name: string;
    password: string;
  }) => {
    const res = await api.post('/auth/register', payload);
    localStorage.setItem('dca_access_token', res.data.access_token);
    localStorage.setItem('dca_refresh_token', res.data.refresh_token);
    setUser(res.data.user);
  };

  const logout = () => {
    localStorage.removeItem('dca_access_token');
    localStorage.removeItem('dca_refresh_token');
    setUser(null);
  };

  const hasPermission = (code: string) => {
    if (!user) return false;
    return user.permissions.includes(code);
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, logout, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
