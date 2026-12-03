import { TriangleAlert } from 'lucide-react';
import type { Version } from '@/api';
import { useResource } from '@/api/use-resource';

export function VersionLabel() {
  const { resource } = useResource<Version>('/version', false);
  const version = resource.state === 'ready' ? resource.data : undefined;
  const known =
    version &&
    typeof version.commit === 'string' &&
    version.commit !== 'unknown' &&
    /^[0-9a-f]{7}$/i.test(version.shortCommit);

  return (
    <span
      className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
      aria-busy={resource.state === 'loading' || undefined}
    >
      Phiên bản
      {resource.state === 'loading' ? (
        <span aria-hidden className="w-16" />
      ) : known ? (
        <>
          <span className="font-mono">{version.shortCommit}</span>
          {version.tag && <span className="font-mono">{version.tag}</span>}
        </>
      ) : (
        <span className="inline-flex items-center gap-1 font-mono text-warning-text">
          <TriangleAlert aria-hidden className="size-3.5" />
          version unknown
        </span>
      )}
    </span>
  );
}
