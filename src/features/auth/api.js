import { refreshAccessToken, setAccessToken } from '@/lib/apiClient';

export async function loginRequest(credentials) {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Login failed.');
  setAccessToken(data.accessToken);
  return data;
}

export async function restoreSession() {
  try {
    return await refreshAccessToken();
  } catch {
    setAccessToken(null);
    return null;
  }
}

export async function logoutRequest() {
  try { await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }); } finally { setAccessToken(null); }
}
