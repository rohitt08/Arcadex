import { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import type { AuditLogEntry } from '@arcadex/types';
import { adminFetch } from '@/lib/admin/apiClient';
import {
  AdminButton,
  EmptyPanel,
  ErrorBanner,
  LoadingPanel,
  PageHeader,
  StatusBadge,
} from '../AdminUi';

export default function ActivityLogsPage() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [actionFilter, setActionFilter] = useState('');
  const [resourceFilter, setResourceFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '30',
        ...(actionFilter.trim() ? { action: actionFilter.trim() } : {}),
        ...(resourceFilter ? { resourceType: resourceFilter } : {}),
      });
      const res = await adminFetch<{ logs: AuditLogEntry[]; total: number }>(
        `/api/admin/audit-logs?${qs.toString()}`,
      );
      setLogs(res.logs);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load audit logs.');
    } finally {
      setLoading(false);
    }
  }, [page, actionFilter, resourceFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Activity & Security Audit Logs"
        description="Immutable append-only ledger of authentication events, game deployments, and configuration changes."
      />

      <div className="adm-card flex flex-wrap items-center gap-3 p-3.5">
        <div className="relative min-w-[200px] flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
            style={{ color: 'var(--adm-text-subtle)' }}
          />
          <input
            value={actionFilter}
            onChange={(e) => {
              setPage(1);
              setActionFilter(e.target.value);
            }}
            placeholder="Filter by action (e.g. game.upload, auth.login)..."
            className="adm-input w-full py-1.5 pl-8 pr-3 text-xs"
          />
        </div>
        <select
          value={resourceFilter}
          onChange={(e) => {
            setPage(1);
            setResourceFilter(e.target.value);
          }}
          className="adm-input px-2.5 py-1.5 text-xs"
        >
          <option value="">All Resources</option>
          <option value="admin_auth">Admin Auth</option>
          <option value="game">Games</option>
          <option value="category">Categories</option>
          <option value="user">Users</option>
          <option value="ad_configuration">Ads</option>
          <option value="site_settings">Settings</option>
          <option value="admin_user">Admin Accounts</option>
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}
      {loading && <LoadingPanel label="Loading immutable audit log..." />}

      {!loading && logs.length === 0 && (
        <EmptyPanel title="No audit events match" description="Administrative actions are recorded automatically." />
      )}

      {!loading && logs.length > 0 && (
        <div className="adm-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead
                className="border-b text-[11px] uppercase"
                style={{
                  borderColor: 'var(--adm-border)',
                  backgroundColor: 'var(--adm-surface-muted)',
                  color: 'var(--adm-text-muted)',
                }}
              >
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-3 py-3">Actor</th>
                  <th className="px-3 py-3">Action</th>
                  <th className="px-3 py-3">Resource</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--adm-border)' }}>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap px-4 py-3 text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>
                      {new Date(l.createdAt).toLocaleString()}
                    </td>
                    <td className="px-3 py-3 font-medium">{l.adminEmail || 'system'}</td>
                    <td className="px-3 py-3">
                      <StatusBadge
                        label={l.action}
                        tone={l.action.includes('failed') || l.action.includes('delete') ? 'danger' : 'accent'}
                      />
                    </td>
                    <td className="px-3 py-3 font-mono text-[11px]">
                      {l.resourceType}
                      {l.resourceId ? `:${l.resourceId.slice(0, 8)}` : ''}
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 font-mono text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>
                      {l.afterData ? JSON.stringify(l.afterData) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div
            className="flex items-center justify-between border-t px-4 py-2.5 text-xs"
            style={{ borderColor: 'var(--adm-border)', color: 'var(--adm-text-muted)' }}
          >
            <span>Total events: {total}</span>
            <div className="flex gap-2">
              <AdminButton size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </AdminButton>
              <AdminButton size="sm" variant="secondary" disabled={page * 30 >= total} onClick={() => setPage((p) => p + 1)}>
                Next
              </AdminButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
