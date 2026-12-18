import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { authService } from '../services/authService.js';
import { forgetPreview } from '../services/guestPreview.js';
import { AuthContext } from './authState.js';

export default function AuthProvider({ children }) {
  const [session, setSession] = useState({ user: null, loading: true });

  useEffect(() => {
    const controller = new AbortController();

    async function restoreSession() {
      try {
        const user = await authService.me(controller.signal);
        if (!controller.signal.aborted) setSession({ user, loading: false });
      } catch (error) {
        if (!controller.signal.aborted) setSession({ user: null, loading: false, unavailable: error.code === 'DATABASE_UNAVAILABLE' });
      }
    }
    restoreSession();
    return () => controller.abort();
  }, []);

  async function authenticate(mode, fields) {
    const user = await authService[mode](fields);
    setSession({ user, loading: false });
  }

  async function updateProfile(fields) {
    const user = await api.patch('/auth/profile', fields);
    setSession({ user, loading: false });
  }

  async function logout() {
    await authService.logout();
    forgetPreview();
    // Discard private state before the route guard can redirect back to a trip.
    window.location.replace('/');
  }

  return <AuthContext.Provider value={{ ...session, authenticate, updateProfile, logout }}>{children}</AuthContext.Provider>;
}
