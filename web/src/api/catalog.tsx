import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { asProblem, request } from '@/api';
import type {
  ClassTaContact,
  LabSummary,
  Me,
  Problem,
  StudentClass,
} from '@/api';
import { useResource } from '@/api/use-resource';

export type LabList =
  | { state: 'loading' }
  | { state: 'ready'; labs: LabSummary[] }
  | { state: 'error'; problem: Problem; retrying?: boolean };

export type ClassEntry = {
  id: string;
  name?: string;
  tas?: ClassTaContact[];
  list: LabList;
};

type Catalog = {
  classes: ClassEntry[];
  namesLoading: boolean;
  namesError?: Problem;
  retryNames: () => void;
  retryingNames: boolean;
  retryLabs: (id: string) => void;
  invalidateLabs: (id: string) => void;
};
const CatalogContext = createContext<Catalog>({
  classes: [],
  namesLoading: false,
  retryNames() {},
  retryingNames: false,
  retryLabs() {},
  invalidateLabs() {},
});

export function useCatalog() {
  return useContext(CatalogContext);
}

export function classLabel(entry: ClassEntry) {
  return entry.name ?? entry.id;
}

export function classTaLabel(entry: ClassEntry) {
  if (entry.tas?.length)
    return `TA: ${entry.tas.map(({ displayName }) => displayName).join(', ')}`;
}

export function CatalogProvider({
  me,
  children,
}: {
  me: Me;
  children: ReactNode;
}) {
  const role = me.user.role;
  const ids = useMemo(
    () =>
      [
        ...new Set(
          me.memberships
            .filter((membership) => membership.role === role)
            .map(({ classId }) => classId),
        ),
      ].sort(),
    [me.memberships, role],
  );
  const [lists, setLists] = useState<Record<string, LabList>>({});
  const [attempts, setAttempts] = useState<Record<string, number>>({});
  const pendingRefreshes = useRef(new Map<string, number>());
  useEffect(() => {
    const pending = pendingRefreshes.current;
    return () => {
      for (const timer of pending.values()) window.clearTimeout(timer);
      pending.clear();
    };
  }, []);
  const {
    resource: classNames,
    retry: retryNames,
    retrying: retryingNames,
  } = useResource<{ classes: StudentClass[] }>('/classes');
  const names = classNames.state === 'ready' ? classNames.data.classes : [];
  const namesError =
    classNames.state === 'error' && classNames.problem.status !== 404
      ? classNames.problem
      : undefined;

  const classes: ClassEntry[] = (
    role === 'admin' ? names.map(({ id }) => id).sort() : ids
  ).map((id) => {
    const info = names.find((entry) => entry.id === id);
    return {
      id,
      ...(info && { name: info.name, tas: info.tas }),
      list: lists[id] ?? { state: 'loading' },
    };
  });

  function reloadLabs(id: string) {
    setAttempts((current) => ({ ...current, [id]: (current[id] ?? 0) + 1 }));
  }

  function invalidateLabs(id: string) {
    const pending = pendingRefreshes.current;
    if (role === 'admin' || !ids.includes(id) || pending.has(id)) return;
    // Batch nearby events by class and keep the last list visible while loading.
    pending.set(
      id,
      window.setTimeout(() => {
        pending.delete(id);
        reloadLabs(id);
      }, 150),
    );
  }

  return (
    <CatalogContext.Provider
      value={{
        classes,
        namesLoading: classNames.state === 'loading',
        ...(namesError && { namesError }),
        retryNames,
        retryingNames,
        invalidateLabs,
        retryLabs: (id) => {
          const timer = pendingRefreshes.current.get(id);
          if (timer !== undefined) {
            window.clearTimeout(timer);
            pendingRefreshes.current.delete(id);
          }
          setLists((current) => {
            const previous = current[id];
            return {
              ...current,
              [id]:
                previous?.state === 'error'
                  ? { ...previous, retrying: true }
                  : { state: 'loading' },
            };
          });
          reloadLabs(id);
        },
      }}
    >
      {role !== 'admin' &&
        ids.map((id) => (
          <ClassLabs
            key={id}
            id={id}
            attempt={attempts[id] ?? 0}
            setLists={setLists}
          />
        ))}
      {children}
    </CatalogContext.Provider>
  );
}

function ClassLabs({
  id,
  attempt,
  setLists,
}: {
  id: string;
  attempt: number;
  setLists: React.Dispatch<React.SetStateAction<Record<string, LabList>>>;
}) {
  useEffect(() => {
    const controller = new AbortController();
    void request<{ labs: LabSummary[] }>(
      `/classes/${encodeURIComponent(id)}/labs`,
      { signal: controller.signal },
    ).then(
      ({ labs }) => {
        if (!controller.signal.aborted)
          setLists((current) => ({
            ...current,
            [id]: { state: 'ready', labs },
          }));
      },
      (error: unknown) => {
        if (!controller.signal.aborted)
          setLists((current) => ({
            ...current,
            [id]: { state: 'error', problem: asProblem(error) },
          }));
      },
    );
    return () => controller.abort();
  }, [id, attempt, setLists]);
  return null;
}
