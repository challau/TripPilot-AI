import { useEffect, useState } from 'react';
import { authService } from '../services/authService.js';
import { AuthContext } from './authState.js';

export default function AuthProvider({ children }) {
  const [session, setSession] = useState({ user: null, loading: true });

  useEffect(() => {
    const controller = new AbortController();

    async function restoreSession() {
      try {
        const user = await authService.me(controller.signal);
        if (!controller.signal.aborted) setSession({ user, loading: false });
      } catch {
        if (!controller.signal.aborted) setSession({ user: null, loading: false });
      }
    }
    restoreSession();
    return () => controller.abort();
  }, []);

  async function authenticate(mode, fields) {
    const user = await authService[mode](fields);
    setSession({ user, loading: false });
  }

  async function logout() {
    await authService.logout();
    setSession({ user: null, loading: false });
  }

  return <AuthContext.Provider value={{ ...session, authenticate, logout }}>{children}</AuthContext.Provider>;
}
