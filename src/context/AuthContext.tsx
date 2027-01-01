import { storage } from '../utils/storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { ApiError, apiRequest, AuthResponse } from '../api';
import { session } from '../session';
import { Workspace } from '../types';

type AuthState = {
  /**
   * Marks requests as coming from the signed-in user. It stays the same while
   * the session is renewed; `apiRequest` always sends the newest token.
   */
  accessToken: string | undefined;
  userName: string;
  userId: string;
  userEmail: string;
  userCity: string;
  roles: Workspace[];
  workspace: Workspace;
  authenticated: boolean;
  /** True from app start until it is known whether someone is still signed in. */
  restoring: boolean;
  authBusy: boolean;
  authMode: 'login' | 'register';
  setAuthMode: (mode: 'login' | 'register') => void;
  setWorkspace: (w: Workspace) => void;
  submitAuth: (email: string, password: string, name: string) => Promise<void>;
  signOut: () => void;
  setUserName: (name: string) => void;
  setUserCity: (city: string) => void;
  setRoles: (roles: Workspace[]) => void;
};

type Profile = Pick<AuthResponse['user'], 'id' | 'email' | 'displayName' | 'fullName' | 'roles' | 'city'>;

const PROFILE_KEY = 'profile';

async function readSavedProfile(): Promise<Profile | null> {
  try {
    return JSON.parse((await storage.getItem(PROFILE_KEY)) ?? 'null');
  } catch {
    return null;
  }
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [userId, setUserId] = useState<string>('');
  const [accessToken, setAccessToken] = useState<string | undefined>();
  const [userName, setUserName] = useState('Player');
  const [userEmail, setUserEmail] = useState('');
  const [userCity, setUserCity] = useState('');
  const [roles, setRoles] = useState<Workspace[]>(['player']);
  const [workspace, setWorkspace] = useState<Workspace>('player');
  const [authenticated, setAuthenticated] = useState<boolean>(false);
  const [restoring, setRestoring] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  const applyProfile = useCallback((profile: Profile, chooseWorkspace: boolean) => {
    setUserId(String(profile.id ?? ''));
    setUserName(profile.displayName || profile.fullName || 'Player');
    setUserEmail(profile.email || '');
    setUserCity(profile.city ?? '');
    const available = (profile.roles ?? []).filter((r): r is Workspace => r !== 'admin');
    const nextRoles: Workspace[] = available.length > 0 ? available : ['player'];
    setRoles(nextRoles);
    if (chooseWorkspace) setWorkspace(nextRoles[0]);
    const { id, email, displayName, fullName, roles: allRoles, city } = profile;
    void storage.setItem(
      PROFILE_KEY,
      JSON.stringify({ id, email, displayName, fullName, roles: allRoles, city }),
    );
  }, []);

  const resetToSignedOut = useCallback(() => {
    void storage.deleteItem(PROFILE_KEY);
    setAccessToken(undefined);
    setUserId('');
    setRoles(['player']);
    setWorkspace('player');
    setAuthenticated(false);
    setAuthMode('login');
  }, []);

  // The server refused to renew the session: it was signed out elsewhere or expired.
  useEffect(() => session.onEnded(resetToSignedOut), [resetToSignedOut]);

  // Restore the session on app start. Being offline does not sign anyone out:
  // the saved profile is shown and screens report that they cannot load.
  useEffect(() => {
    let active = true;
    async function restoreSession() {
      const tokens = await session.restore();
      if (!tokens || !active) return;
      const saved = await readSavedProfile();
      if (!active) return;
      if (saved) {
        applyProfile(saved, true);
        setAccessToken(tokens.accessToken);
        setAuthenticated(true);
        setRestoring(false);
      }
      try {
        const profile = await apiRequest<Profile>('/users/me', {}, tokens.accessToken);
        if (!active || !session.accessToken()) return;
        applyProfile(profile, !saved);
        setAccessToken(session.accessToken());
        setAuthenticated(true);
      } catch (error) {
        // A refused session has already been ended by apiRequest.
        if (error instanceof ApiError && error.status === 401) return;
      }
    }
    void restoreSession().finally(() => {
      if (active) setRestoring(false);
    });
    return () => {
      active = false;
    };
  }, [applyProfile]);

  const submitAuth = useCallback(
    async (email: string, password: string, name: string) => {
      setAuthBusy(true);
      try {
        const response = await apiRequest<AuthResponse>(
          authMode === 'login' ? '/auth/login' : '/auth/register',
          {
            method: 'POST',
            body: JSON.stringify(
              authMode === 'login'
                ? { email: email.trim(), password }
                : { email: email.trim(), password, displayName: name.trim() },
            ),
          },
        );
        await session.start({
          accessToken: response.accessToken,
          refreshToken: response.refreshToken,
        });
        applyProfile({ ...response.user, email: response.user.email || email.trim() }, true);
        setAccessToken(response.accessToken);
        setAuthenticated(true);
      } finally {
        setAuthBusy(false);
      }
    },
    [authMode, applyProfile],
  );

  const handleSignOut = useCallback(() => {
    const token = session.accessToken();
    if (token) {
      apiRequest('/auth/logout', { method: 'POST' }, token).catch(() => undefined);
    }
    void session.clear();
    resetToSignedOut();
  }, [resetToSignedOut]);

  return (
    <AuthContext.Provider
      value={{
        accessToken,
        userName,
        userId,
        userEmail,
        userCity,
        roles,
        workspace,
        authenticated,
        restoring,
        authBusy,
        authMode,
        setAuthMode,
        setWorkspace,
        submitAuth,
        signOut: handleSignOut,
        setUserName,
        setUserCity,
        setRoles,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
