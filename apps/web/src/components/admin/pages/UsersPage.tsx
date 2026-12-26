import { useCallback, useEffect, useState } from 'react';
import { Eye, Search, ShieldBan, ShieldCheck, Trash2, X } from 'lucide-react';
import { adminFetch } from '@/lib/admin/apiClient';
import { useAdminAuth } from '@/lib/admin/AdminAuthContext';
import {
  AdminButton,
  ConfirmDialog,
  EmptyPanel,
  ErrorBanner,
  LoadingPanel,
  PageHeader,
  StatusBadge,
  useToast,
} from '../AdminUi';

interface AdminUserRow {
  id: string;
  username: string;
  displayName: string;
  email: string;
  status: 'active' | 'suspended' | 'deleted';
  role: string;
  totalPlays: number;
  lastActiveAt: string | null;
  createdAt: string;
}

export default function UsersPage() {
  const { hasPermission } = useAdminAuth();
  const { pushToast } = useToast();
  const canManage = hasPermission('users:manage');

  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [detail, setDetail] = useState<{
    profile: Record<string, unknown>;
    sessions: Array<Record<string, unknown>>;
    scores: Array<Record<string, unknown>>;
  } | null>(null);

  const [confirmAction, setConfirmAction] = useState<{
    user: AdminUserRow;
    type: 'suspend' | 'reactivate' | 'delete';
  } | null>(null);
  const [acting, setActing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '25',
        status: statusFilter,
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      const res = await adminFetch<{ users: AdminUserRow[]; total: number }>(
        `/api/admin/users?${qs.toString()}`,
      );
      setUsers(res.users);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDetail = async (id: string) => {
    try {
      const res = await adminFetch<{
        profile: Record<string, unknown>;
        sessions: Array<Record<string, unknown>>;
        scores: Array<Record<string, unknown>>;
      }>(`/api/admin/users/${id}`);
      setDetail(res);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to inspect user.');
    }
  };

  const runConfirm = async () => {
    if (!confirmAction) return;
    setActing(true);
    try {
      const { user, type } = confirmAction;
      if (type === 'delete') {
        await adminFetch(`/api/admin/users/${user.id}`, { method: 'DELETE' });
        pushToast('success', `Deleted user ${user.username}.`);
      } else {
        const nextStatus = type === 'suspend' ? 'suspended' : 'active';
        await adminFetch(`/api/admin/users/${user.id}/status`, {
          method: 'PATCH',
          body: { status: nextStatus },
        });
        pushToast('success', `User ${user.username} is now ${nextStatus}.`);
      }
      setConfirmAction(null);
      await load();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setActing(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Users"
        description="Search registered players, inspect game history and scores, or moderate account access."
      />

      <div className="adm-card flex flex-wrap items-center gap-3 p-3.5">
        <div className="relative min-w-[200px] flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
            style={{ color: 'var(--adm-text-subtle)' }}
          />
          <input
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search username or display name..."
            className="adm-input w-full py-1.5 pl-8 pr-3 text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="adm-input px-2.5 py-1.5 text-xs"
        >
          <option value="all">All Active / Suspended</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}
      {loading && <LoadingPanel label="Loading users..." />}

      {!loading && users.length === 0 && (
        <EmptyPanel title="No users found" description="Try adjusting your search query or status filter." />
      )}

      {!loading && users.length > 0 && (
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
                  <th className="px-4 py-3">User</th>
                  <th className="px-3 py-3">Email</th>
                  <th className="px-3 py-3">Role</th>
                  <th className="px-3 py-3">Plays</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--adm-border)' }}>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{u.displayName}</p>
                      <p className="font-mono text-[11px]" style={{ color: 'var(--adm-text-subtle)' }}>
                        @{u.username}
                      </p>
                    </td>
                    <td className="px-3 py-3">{u.email || '—'}</td>
                    <td className="px-3 py-3">
                      <StatusBadge label={u.role} tone={u.role === 'Player' ? 'neutral' : 'accent'} />
                    </td>
                    <td className="adm-tabular px-3 py-3 font-semibold">{u.totalPlays}</td>
                    <td className="px-3 py-3">
                      <StatusBadge label={u.status} tone={u.status === 'active' ? 'success' : 'danger'} />
                    </td>
                    <td className="px-3 py-3" style={{ color: 'var(--adm-text-muted)' }}>
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void openDetail(u.id)}
                          title="Inspect profile"
                          className="p-1.5 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        {canManage && (
                          <>
                            {u.status === 'active' ? (
                              <button
                                type="button"
                                onClick={() => setConfirmAction({ user: u, type: 'suspend' })}
                                title="Suspend"
                                className="p-1.5 cursor-pointer"
                                style={{ color: 'var(--adm-warn)' }}
                              >
                                <ShieldBan className="h-3.5 w-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmAction({ user: u, type: 'reactivate' })}
                                title="Reactivate"
                                className="p-1.5 cursor-pointer"
                                style={{ color: 'var(--adm-success)' }}
                              >
                                <ShieldCheck className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmAction({ user: u, type: 'delete' })}
                              title="Delete account"
                              className="p-1.5 cursor-pointer"
                              style={{ color: 'var(--adm-danger)' }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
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
            <span>Total: {total} users</span>
            <div className="flex gap-2">
              <AdminButton size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </AdminButton>
              <AdminButton size="sm" variant="secondary" disabled={page * 25 >= total} onClick={() => setPage((p) => p + 1)}>
                Next
              </AdminButton>
            </div>
          </div>
        </div>
      )}

      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="adm-card max-h-[88dvh] w-full max-w-2xl overflow-y-auto p-5 text-xs">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold">
                Player Profile: {String(detail.profile.display_name ?? '')}
              </h2>
              <button type="button" onClick={() => setDetail(null)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-lg p-3" style={{ backgroundColor: 'var(--adm-surface-muted)' }}>
              <div>Username: <strong>@{String(detail.profile.username ?? '')}</strong></div>
              <div>Email: <strong>{String(detail.profile.email ?? 'N/A')}</strong></div>
              <div>Total Plays: <strong>{String(detail.profile.total_plays ?? 0)}</strong></div>
              <div>Playtime: <strong>{Math.round(Number(detail.profile.total_playtime_seconds ?? 0) / 60)}m</strong></div>
            </div>
            <h3 className="mt-4 mb-2 font-bold">Recent Sessions ({detail.sessions.length})</h3>
            <div className="space-y-1">
              {detail.sessions.length === 0 ? (
                <p style={{ color: 'var(--adm-text-muted)' }}>No sessions recorded.</p>
              ) : (
                detail.sessions.slice(0, 8).map((s, idx) => (
                  <div key={idx} className="flex justify-between border-b py-1" style={{ borderColor: 'var(--adm-border)' }}>
                    <span>{(s.games as { title?: string } | null)?.title ?? String(s.game_id)}</span>
                    <span>{String(s.duration_seconds)}s · {String(s.device_type)}</span>
                  </div>
                ))
              )}
            </div>
            <h3 className="mt-4 mb-2 font-bold">Recent Scores ({detail.scores.length})</h3>
            <div className="space-y-1">
              {detail.scores.length === 0 ? (
                <p style={{ color: 'var(--adm-text-muted)' }}>No scores submitted.</p>
              ) : (
                detail.scores.slice(0, 8).map((sc, idx) => (
                  <div key={idx} className="flex justify-between border-b py-1" style={{ borderColor: 'var(--adm-border)' }}>
                    <span>{(sc.games as { title?: string } | null)?.title ?? String(sc.game_id)}</span>
                    <span className="adm-tabular font-bold">{Number(sc.score).toLocaleString()}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={
          confirmAction?.type === 'delete'
            ? 'Delete User Account?'
            : confirmAction?.type === 'suspend'
              ? 'Suspend User Account?'
              : 'Reactivate User Account?'
        }
        description={`Confirm ${confirmAction?.type} action for @${confirmAction?.user.username}.`}
        confirmLabel={confirmAction?.type ?? 'Confirm'}
        destructive={confirmAction?.type !== 'reactivate'}
        loading={acting}
        onConfirm={() => void runConfirm()}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
