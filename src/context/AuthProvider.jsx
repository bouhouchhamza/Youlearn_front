import { useEffect, useRef, useState } from "react";
import { AuthContext } from "./AuthContext";
import { authApi } from "../services/api";

const TOKEN_KEY = "eduLearn_token";

export default function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const sessionRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function restoreSession() {
      const token = sessionStorage.getItem(TOKEN_KEY);
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const profile = await authApi.profile(token, controller.signal);
        if (cancelled || sessionRef.current || sessionStorage.getItem(TOKEN_KEY) !== token) return;
        const restored = { token, profile, controller: new AbortController() };
        sessionRef.current = restored;
        setSession(restored);
      } catch (error) {
        if (cancelled) return;
        if (error.status === 401 || error.status === 403) {
          sessionStorage.removeItem(TOKEN_KEY);
        }
        sessionRef.current = null;
        setSession(null);
        setNotice(error.status === 401 || error.status === 403
          ? "Session expirée ou invalide. Reconnectez-vous."
          : "Impossible de vérifier la session. Réessayez.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    restoreSession();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  async function login(credentials) {
    const token = await authApi.login(credentials);
    const profile = await authApi.profile(token);
    const newSession = { token, profile, controller: new AbortController() };
    sessionStorage.setItem(TOKEN_KEY, token);
    sessionRef.current = newSession;
    setNotice("");
    setSession(newSession);
    return profile;
  }

  function logout() {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionRef.current?.controller.abort();
    sessionRef.current = null;
    setSession(null);
    setNotice("");
  }

  function expireSession(expiredSession) {
    if (!expiredSession || sessionRef.current !== expiredSession) return;
    sessionStorage.removeItem(TOKEN_KEY);
    expiredSession.controller.abort();
    sessionRef.current = null;
    setSession(null);
    setNotice("Session expirée ou invalide. Reconnectez-vous.");
  }

  return (
    <AuthContext.Provider value={{
      session,
      user: session?.profile || null,
      token: session?.token || null,
      isAuthenticated: Boolean(session),
      loading,
      notice,
      login,
      logout,
      expireSession,
    }}>
      {children}
    </AuthContext.Provider>
  );
}
