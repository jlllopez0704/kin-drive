import { useCallback, useEffect, useState } from 'react';
import { loginRequest, logoutRequest, restoreSession } from './api';
import { setAccessToken } from '@/lib/apiClient';

export function useAuth() {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    localStorage.removeItem('kindrive_token');
    localStorage.removeItem('famden_token');
    localStorage.removeItem('homenest_token');
    localStorage.removeItem('kindrive_user');
    localStorage.removeItem('famden_user');
    localStorage.removeItem('homenest_user');
    restoreSession().then((session) => {
      setUser(session?.user || null);
      setToken(session?.accessToken || null);
      setReady(true);
    });
    const expire = () => { setAccessToken(null); setToken(null); setUser(null); };
    window.addEventListener('kindrive:auth-expired', expire);
    return () => window.removeEventListener('kindrive:auth-expired', expire);
  }, []);

  const login = useCallback(async (credentials) => {
    const session = await loginRequest(credentials);
    setUser(session.user);
    setToken(session.accessToken);
    return session.user;
  }, []);

  const logout = useCallback(async () => {
    await logoutRequest();
    setToken(null);
    setUser(null);
  }, []);

  return { user, token, ready, login, logout, setUser };
}
