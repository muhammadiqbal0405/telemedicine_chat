import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authApi, setAccessToken } from '../services/api';
import { getDeviceId } from '../services/deviceId';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const bootstrapSession = useCallback(async () => {
    try {
      const res = await authApi.refresh();
      if (res?.data?.accessToken && res?.data?.user) {
        setAccessToken(res.data.accessToken);
        setUser(res.data.user);
        return;
      }
    } catch {
      // Fallback to auto-login as default Admin research account
    }

    try {
      const loginRes = await authApi.login({
        email: 'admin@telemed-research.local',
        password: 'TelemedResearch!2026',
        deviceId: getDeviceId(),
      });
      setAccessToken(loginRes.data.accessToken);
      setUser(loginRes.data.user);
    } catch {
      setAccessToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    bootstrapSession();
  }, [bootstrapSession]);

  const login = async (email, password) => {
    const res = await authApi.login({ email, password, deviceId: getDeviceId() });
    setAccessToken(res.data.accessToken);
    setUser(res.data.user);
    return res.data.user;
  };

  const register = async (payload) => {
    const res = await authApi.register(payload);
    setAccessToken(res.data.accessToken);
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  };

  const refreshProfile = async () => {
    const res = await authApi.me();
    setUser(res.data);
    return res.data;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
