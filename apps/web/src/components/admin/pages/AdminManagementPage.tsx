import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { KeyRound, Plus, ShieldCheck, X } from 'lucide-react';
import type { AdminPermission, AdminPermissionCode, AdminRole } from '@arcadex/types';
import { adminFetch } from '@/lib/admin/apiClient';
import {
  AdminButton,
  ErrorBanner,
  LoadingPanel,
  PageHeader,
  StatusBadge,
  useToast,
} from '../AdminUi';

interface AdminRecord {
  id: string;
  email: string;
  displayName: string;
  roleId: string;
  roleSlug: string;
  roleName: string;
  status: 'active' | 'suspended' | 'revoked';
  lastLoginAt: string | null;
}

export default function AdminManagementPage() {
  const { pushToast } = useToast();
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [roles, setRoles] = useState<AdminRole[]>([]);
  const [permissions, setPermissions] = useState<AdminPermission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRoleId, setNewRoleId] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [aRes, rRes] = await Promise.all([
        adminFetch<{ admins: AdminRecord[] }>('/api/admin/admins'),
        adminFetch<{ roles: AdminRole[]; permissions: AdminPermission[] }>('/api/admin/roles'),
      ]);
      setAdmins(aRes.admins);
      setRoles(rRes.roles);
      setPermissions(rRes.permissions);
      if (rRes.roles[0] && !newRoleId) setNewRoleId(rRes.roles[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin management.');
    } finally {
      setLoading(false);
    }
  }, [newRoleId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreateAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminFetch('/api/admin/admins', {
        method: 'POST',
        body: {
          email: newEmail,
          displayName: newName,
          password: newPassword || undefined,
          roleId: newRoleId,
        },
      });
      pushToast('success', `Administrator ${newEmail} configured.`);
      setCreateOpen(false);
      setNewEmail('');
      setNewName('');
      setNewPassword('');
      await load();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to add administrator.');
    } finally {
      setSaving(false);
    }
  };

  const updateAdmin = async (
    id: string,
    body: { roleId?: string; status?: 'active' | 'suspended' | 'revoked'; revokeSessions?: boolean },
  ) => {
    try {
      await adminFetch(`/api/admin/admins/${id}`, { method: 'PATCH', body });
      pushToast('success', 'Administrator updated.');
      await load();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const toggleRolePermission = async (role: AdminRole, code: AdminPermissionCode) => {
    const exists = role.permissions.includes(code);
    const next = exists
      ? role.permissions.filter((p) => p !== code)
      : [...role.permissions, code];
    try {
      await adminFetch(`/api/admin/roles/${role.id}`, {
        method: 'PATCH',
        body: { permissionCodes: next },
      });
      pushToast('success', `Updated permissions for ${role.name}.`);
      await load();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Permission update failed.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Management & RBAC"
        description="Super Admin control over administrator accounts, roles, granular permissions, and session revocation."
        actions={
          <AdminButton onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Administrator
          </AdminButton>
        }
      />

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}
      {loading && <LoadingPanel label="Loading administrators and RBAC matrix..." />}

      {!loading && (
        <>
          <div className="adm-card overflow-hidden">
            <div className="border-b px-4 py-3 text-sm font-bold" style={{ borderColor: 'var(--adm-border)' }}>
              Administrators ({admins.length})
            </div>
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
                    <th className="px-4 py-2.5">Admin</th>
                    <th className="px-3 py-2.5">Role</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Last Login</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--adm-border)' }}>
                  {admins.map((a) => (
                    <tr key={a.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold">{a.displayName}</p>
                        <p className="text-[11px]" style={{ color: 'var(--adm-text-subtle)' }}>
                          {a.email}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <select
                          value={a.roleId}
                          onChange={(e) => void updateAdmin(a.id, { roleId: e.target.value })}
                          className="adm-input px-2 py-1 text-xs"
                        >
                          {roles.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge
                          label={a.status}
                          tone={a.status === 'active' ? 'success' : 'danger'}
                        />
                      </td>
                      <td className="px-3 py-3" style={{ color: 'var(--adm-text-muted)' }}>
                        {a.lastLoginAt ? new Date(a.lastLoginAt).toLocaleString() : 'Never'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          <AdminButton
                            size="sm"
                            variant="secondary"
                            onClick={() => void updateAdmin(a.id, { revokeSessions: true })}
                            title="Invalidate all active JWTs"
                          >
                            <KeyRound className="h-3 w-3" />
                            Revoke Sessions
                          </AdminButton>
                          <AdminButton
                            size="sm"
                            variant={a.status === 'active' ? 'danger' : 'secondary'}
                            onClick={() =>
                              void updateAdmin(a.id, {
                                status: a.status === 'active' ? 'suspended' : 'active',
                              })
                            }
                          >
                            {a.status === 'active' ? 'Suspend' : 'Activate'}
                          </AdminButton>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="adm-card p-5 text-xs">
            <div className="mb-3 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" style={{ color: 'var(--adm-accent)' }} />
              <h2 className="text-sm font-bold">Role Permission Matrix</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--adm-border)' }}>
                    <th className="py-2 pr-4 font-semibold">Permission</th>
                    {roles.map((r) => (
                      <th key={r.id} className="px-3 py-2 text-center font-semibold">
                        {r.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--adm-border)' }}>
                  {permissions.map((perm) => (
                    <tr key={perm.id}>
                      <td className="py-2 pr-4">
                        <p className="font-mono font-semibold">{perm.code}</p>
                        <p className="text-[11px]" style={{ color: 'var(--adm-text-subtle)' }}>
                          {perm.description}
                        </p>
                      </td>
                      {roles.map((role) => (
                        <td key={role.id} className="px-3 py-2 text-center">
                          <input
                            type="checkbox"
                            disabled={role.slug === 'super_admin'}
                            checked={
                              role.slug === 'super_admin' ||
                              role.permissions.includes(perm.code)
                            }
                            onChange={() => void toggleRolePermission(role, perm.code)}
                            className="cursor-pointer"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="adm-card w-full max-w-md p-5 text-xs">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold">Add Administrator</h2>
              <button type="button" onClick={() => setCreateOpen(false)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateAdmin} className="space-y-3">
              <div>
                <label className="mb-1 block font-semibold">Email *</label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="adm-input w-full px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Display Name *</label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="adm-input w-full px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">
                  Initial Password (required for new Auth user)
                </label>
                <input
                  type="password"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 8 characters"
                  className="adm-input w-full px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Role *</label>
                <select
                  required
                  value={newRoleId}
                  onChange={(e) => setNewRoleId(e.target.value)}
                  className="adm-input w-full px-3 py-2"
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <AdminButton type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
                  Cancel
                </AdminButton>
                <AdminButton type="submit" loading={saving}>
                  Create Admin
                </AdminButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
