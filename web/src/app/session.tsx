import {
  createContext,
  useContext,
  useState,
  useSyncExternalStore,
} from 'react';
import type { ReactNode } from 'react';
import {
  asProblem,
  readToken,
  request,
  saveToken,
  subscribeToSession,
} from '@/api';
import type { Me, Problem } from '@/api';
import { useResource } from '@/api/use-resource';

function useSessionState() {
  const token = useSyncExternalStore(subscribeToSession, readToken, () => null);
  const { resource, retry } = useResource<Me>('/auth/me', true, token);
  const [leaving, setLeaving] = useState(false);
  const [logoutProblem, setLogoutProblem] = useState<Problem>();

  async function logout() {
    if (leaving) return;
    setLeaving(true);
    setLogoutProblem(undefined);
    try {
      await request<void>('/auth/logout', { method: 'POST' });
      if (readToken() === token) saveToken(null);
    } catch (error) {
      const problem = asProblem(error);
      if (problem.status !== 401 && readToken() === token)
        setLogoutProblem(problem);
    } finally {
      setLeaving(false);
    }
  }

  return { token, resource, retry, leaving, logoutProblem, logout };
}

const SessionContext = createContext<ReturnType<typeof useSessionState> | null>(
  null,
);

export function SessionProvider({ children }: { children: ReactNode }) {
  const session = useSessionState();
  return (
    <SessionContext.Provider value={session}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error('Missing SessionProvider');
  return session;
}
