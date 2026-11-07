import { apiJson, refreshAccessToken, setAccessToken } from '@/lib/apiClient';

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

export async function getProfileRequest() {
  return await apiJson('/api/auth/profile');
}

export async function updateProfileRequest(profileData) {
  return await apiJson('/api/auth/profile', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profileData),
  });
}

export async function changePasswordRequest(currentPassword, newPassword) {
  return await apiJson('/api/auth/change-password', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}
