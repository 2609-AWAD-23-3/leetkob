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
  sessionEndReason,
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
    if (!token || leaving) return;
    setLeaving(true);
    setLogoutProblem(undefined);
    try {
      await request<void>('/auth/logout', {
        method: 'POST',
        unauthorizedReason: 'logout',
      });
      const current = readToken();
      if (current === token || current === null) saveToken(null, 'logout');
    } catch (error) {
      const problem = asProblem(error);
      const current = readToken();
      if (current === null) saveToken(null, 'logout');
      else if (problem.status !== 401 && current === token)
        setLogoutProblem(problem);
    } finally {
      setLeaving(false);
    }
  }

  return {
    token,
    endReason: sessionEndReason(),
    resource,
    retry,
    leaving,
    logoutProblem,
    logout,
  };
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
