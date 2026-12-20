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
  | {
      state: 'ready';
      labs: LabSummary[];
      refreshError?: Problem;
      retrying?: boolean;
    }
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
  revalidateLabs: (id?: string) => (() => void) | undefined;
};
const labListFreshMs = 3000;
type LabListLoad = { completedAt?: number };
const CatalogContext = createContext<Catalog>({
  classes: [],
  namesLoading: false,
  retryNames() {},
  retryingNames: false,
  retryLabs() {},
  invalidateLabs() {},
  revalidateLabs: () => undefined,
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
  const loads = useRef(new Map<string, LabListLoad>());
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

  function revalidateLabs(classId?: string) {
    const timers: number[] = [];
    for (const id of ids) {
      if (classId !== undefined && id !== classId) continue;
      const load = loads.current.get(id);
      if (load?.completedAt === undefined) continue;
      const remaining = labListFreshMs - (Date.now() - load.completedAt);
      if (remaining <= 0) {
        invalidateLabs(id);
      } else {
        // A quick return can miss a result too. Wait out the freshness window
        // and skip this check if SSE or a retry has already started another load.
        timers.push(
          window.setTimeout(() => {
            if (loads.current.get(id) === load) invalidateLabs(id);
          }, remaining),
        );
      }
    }
    return () => {
      for (const timer of timers) window.clearTimeout(timer);
    };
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
        revalidateLabs,
        retryLabs: (id) => {
          const timer = pendingRefreshes.current.get(id);
          if (timer !== undefined) {
            window.clearTimeout(timer);
            pendingRefreshes.current.delete(id);
          }
          setLists((current) => {
            const previous = current[id];
            if (!previous || previous.state === 'loading') return current;
            return {
              ...current,
              [id]: { ...previous, retrying: true },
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
            loads={loads}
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
  loads,
  setLists,
}: {
  id: string;
  attempt: number;
  loads: React.RefObject<Map<string, LabListLoad>>;
  setLists: React.Dispatch<React.SetStateAction<Record<string, LabList>>>;
}) {
  useEffect(() => {
    const controller = new AbortController();
    const load: LabListLoad = {};
    loads.current.set(id, load);
    void request<{ labs: LabSummary[] }>(
      `/classes/${encodeURIComponent(id)}/labs`,
      { signal: controller.signal },
    ).then(
      ({ labs }) => {
        if (controller.signal.aborted) return;
        load.completedAt = Date.now();
        setLists((current) => ({
          ...current,
          [id]: { state: 'ready', labs },
        }));
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        load.completedAt = Date.now();
        const problem = asProblem(error);
        setLists((current) => {
          const previous = current[id];
          return {
            ...current,
            [id]:
              previous?.state === 'ready'
                ? { state: 'ready', labs: previous.labs, refreshError: problem }
                : { state: 'error', problem },
          };
        });
      },
    );
    return () => {
      controller.abort();
      loads.current.delete(id);
    };
  }, [id, attempt, loads, setLists]);
  return null;
}
