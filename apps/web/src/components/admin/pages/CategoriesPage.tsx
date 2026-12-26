import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Edit3, Plus, Trash2, Upload, X } from 'lucide-react';
import type { Category } from '@arcadex/types';
import { slugify } from '@arcadex/utilities';
import { adminFetch } from '@/lib/admin/apiClient';
import { useAdminAuth } from '@/lib/admin/AdminAuthContext';
import {
  AdminButton,
  ConfirmDialog,
  ErrorBanner,
  LoadingPanel,
  PageHeader,
  StatusBadge,
  useToast,
} from '../AdminUi';

type CategoryRow = Category & { gameCount?: number };

export default function CategoriesPage() {
  const { hasPermission } = useAdminAuth();
  const { pushToast } = useToast();
  const canManage = hasPermission('categories:manage');

  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [form, setForm] = useState<Partial<CategoryRow>>({});
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<CategoryRow | null>(null);
  const [reassignTo, setReassignTo] = useState('');
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<{ categories: CategoryRow[] }>('/api/admin/categories');
      setCategories(res.categories);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load categories.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openModal = (cat?: CategoryRow) => {
    if (cat) {
      setEditing(cat);
      setForm({ ...cat });
    } else {
      setEditing(null);
      setForm({
        name: '',
        slug: '',
        description: '',
        icon: 'Gamepad2',
        iconUrl: '',
        bannerUrl: '',
        color: '#7856FF',
        accentBg: 'rgba(120, 86, 255, 0.18)',
        sortOrder: categories.length + 1,
        isEnabled: true,
        seoTitle: '',
        seoDescription: '',
        canonicalUrl: '',
      });
    }
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await adminFetch(`/api/admin/categories/${editing.id}`, { method: 'PATCH', body: form });
        pushToast('success', 'Category updated.');
      } else {
        await adminFetch('/api/admin/categories', { method: 'POST', body: form });
        pushToast('success', 'Category created.');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to save category.');
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= categories.length) return;
    const next = [...categories];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setCategories(next);
    try {
      await adminFetch('/api/admin/categories/reorder', {
        method: 'POST',
        body: { orderedIds: next.map((c) => c.id) },
      });
      pushToast('success', 'Category order updated.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Reorder failed.');
      await load();
    }
  };

  const handleUploadImage = async (field: 'iconUrl' | 'bannerUrl', file: File) => {
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('assetType', field === 'iconUrl' ? 'category_icon' : 'category_banner');
      const res = await adminFetch<{ publicUrl: string }>('/api/admin/assets/upload', {
        method: 'POST',
        body: fd,
        isFormData: true,
      });
      setForm((p) => ({ ...p, [field]: res.publicUrl }));
      pushToast('success', 'Uploaded image to R2.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const qs = reassignTo ? `?reassignTo=${encodeURIComponent(reassignTo)}` : '';
      await adminFetch(`/api/admin/categories/${deleteTarget.id}${qs}`, { method: 'DELETE' });
      pushToast('success', `Deleted "${deleteTarget.name}".`);
      setDeleteTarget(null);
      setReassignTo('');
      await load();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Categories"
        description="Organize genres, icons, banners, SEO metadata, and display ordering."
        actions={
          canManage && (
            <AdminButton onClick={() => openModal()}>
              <Plus className="h-4 w-4" />
              New Category
            </AdminButton>
          )
        }
      />

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}
      {loading && <LoadingPanel label="Loading categories..." />}

      {!loading && (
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
                  <th className="px-4 py-3">Order</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3">Slug</th>
                  <th className="px-3 py-3">Games</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--adm-border)' }}>
                {categories.map((cat, idx) => (
                  <tr key={cat.id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <span className="adm-tabular w-5 font-semibold">{idx + 1}</span>
                        {canManage && (
                          <>
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => void handleMove(idx, -1)}
                              className="rounded p-1 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === categories.length - 1}
                              onClick={() => void handleMove(idx, 1)}
                              className="rounded p-1 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 font-semibold">
                      <span
                        className="mr-2 inline-block h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.name}
                    </td>
                    <td className="px-3 py-3 font-mono" style={{ color: 'var(--adm-text-muted)' }}>
                      /{cat.slug}
                    </td>
                    <td className="adm-tabular px-3 py-3 font-semibold">{cat.gameCount ?? 0}</td>
                    <td className="px-3 py-3">
                      <StatusBadge
                        label={cat.isEnabled === false ? 'disabled' : 'enabled'}
                        tone={cat.isEnabled === false ? 'neutral' : 'success'}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canManage && (
                        <div className="inline-flex items-center gap-1">
                          <button type="button" onClick={() => openModal(cat)} className="p-1.5 cursor-pointer">
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteTarget(cat);
                              setReassignTo(categories.find((c) => c.id !== cat.id)?.id ?? '');
                            }}
                            className="p-1.5 cursor-pointer"
                            style={{ color: 'var(--adm-danger)' }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="adm-card max-h-[90dvh] w-full max-w-xl overflow-y-auto p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold">{editing ? 'Edit Category' : 'New Category'}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold">Name *</label>
                  <input
                    required
                    value={form.name ?? ''}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        name: e.target.value,
                        slug: editing ? p.slug : slugify(e.target.value),
                      }))
                    }
                    className="adm-input w-full px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Slug *</label>
                  <input
                    required
                    value={form.slug ?? ''}
                    onChange={(e) => setForm((p) => ({ ...p, slug: slugify(e.target.value) }))}
                    className="adm-input w-full px-3 py-2 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Description</label>
                <textarea
                  rows={2}
                  value={form.description ?? ''}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  className="adm-input w-full px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold">Icon URL (optional)</label>
                  <div className="flex gap-1.5">
                    <input
                      value={form.iconUrl ?? ''}
                      onChange={(e) => setForm((p) => ({ ...p, iconUrl: e.target.value }))}
                      className="adm-input flex-1 px-2.5 py-1.5"
                    />
                    <label className="adm-input px-2 py-1.5 cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadImage('iconUrl', f);
                        }}
                      />
                    </label>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Banner URL (optional)</label>
                  <div className="flex gap-1.5">
                    <input
                      value={form.bannerUrl ?? ''}
                      onChange={(e) => setForm((p) => ({ ...p, bannerUrl: e.target.value }))}
                      className="adm-input flex-1 px-2.5 py-1.5"
                    />
                    <label className="adm-input px-2 py-1.5 cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadImage('bannerUrl', f);
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold">Accent Color</label>
                  <input
                    value={form.color ?? '#7856FF'}
                    onChange={(e) => setForm((p) => ({ ...p, color: e.target.value }))}
                    className="adm-input w-full px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">SEO Title</label>
                  <input
                    value={form.seoTitle ?? ''}
                    onChange={(e) => setForm((p) => ({ ...p, seoTitle: e.target.value }))}
                    className="adm-input w-full px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold">SEO Description</label>
                <input
                  value={form.seoDescription ?? ''}
                  onChange={(e) => setForm((p) => ({ ...p, seoDescription: e.target.value }))}
                  className="adm-input w-full px-3 py-2"
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isEnabled !== false}
                  onChange={(e) => setForm((p) => ({ ...p, isEnabled: e.target.checked }))}
                />
                <span>Category Enabled on Public Site</span>
              </label>
              <div className="flex justify-end gap-2 pt-3">
                <AdminButton type="button" variant="secondary" onClick={() => setModalOpen(false)}>
                  Cancel
                </AdminButton>
                <AdminButton type="submit" loading={saving}>
                  Save Category
                </AdminButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (deleteTarget.gameCount ?? 0) > 0 ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="adm-card w-full max-w-md p-5 text-xs">
            <h3 className="text-sm font-bold">Reassign Games Before Deleting</h3>
            <p className="mt-1" style={{ color: 'var(--adm-text-muted)' }}>
              "{deleteTarget.name}" contains {deleteTarget.gameCount} game(s). Choose a target category to
              reassign them to before deletion:
            </p>
            <select
              value={reassignTo}
              onChange={(e) => setReassignTo(e.target.value)}
              className="adm-input mt-3 w-full px-3 py-2"
            >
              {categories
                .filter((c) => c.id !== deleteTarget.id)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
            <div className="mt-4 flex justify-end gap-2">
              <AdminButton variant="secondary" onClick={() => setDeleteTarget(null)}>
                Cancel
              </AdminButton>
              <AdminButton
                variant="danger"
                loading={deleting}
                disabled={!reassignTo}
                onClick={() => void handleDelete()}
              >
                Reassign & Delete
              </AdminButton>
            </div>
          </div>
        </div>
      ) : (
        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete Category?"
          description={`Permanently delete "${deleteTarget?.name}"?`}
          confirmLabel="Delete"
          loading={deleting}
          onConfirm={() => void handleDelete()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
