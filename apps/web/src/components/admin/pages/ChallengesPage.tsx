import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CalendarClock, Edit3, Plus, Trash2, X } from 'lucide-react';
import type { DailyChallenge, Game } from '@arcadex/types';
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

export default function ChallengesPage() {
  const { hasPermission } = useAdminAuth();
  const { pushToast } = useToast();
  const canManage = hasPermission('challenges:manage');

  const [challenges, setChallenges] = useState<DailyChallenge[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DailyChallenge | null>(null);
  const [form, setForm] = useState<Partial<DailyChallenge>>({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DailyChallenge | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cRes, gRes] = await Promise.all([
        adminFetch<{ challenges: DailyChallenge[] }>('/api/admin/challenges'),
        adminFetch<{ games: Game[] }>('/api/admin/games?limit=100'),
      ]);
      setChallenges(cRes.challenges);
      setGames(gRes.games);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load daily challenges.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openModal = (ch?: DailyChallenge) => {
    const now = new Date();
    const tomorrow = new Date(now.getTime() + 86400000);
    if (ch) {
      setEditing(ch);
      setForm({
        ...ch,
        startsAt: ch.startsAt.slice(0, 16),
        endsAt: ch.endsAt.slice(0, 16),
      });
    } else {
      setEditing(null);
      setForm({
        title: '',
        gameId: games[0]?.id ?? '',
        slotKey: 'daily',
        instructions: '',
        difficulty: 'medium',
        rewardType: 'xp',
        rewardValue: 100,
        rewardLabel: '100 XP',
        startsAt: now.toISOString().slice(0, 16),
        endsAt: tomorrow.toISOString().slice(0, 16),
        status: 'draft',
      });
    }
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        startsAt: new Date(String(form.startsAt)).toISOString(),
        endsAt: new Date(String(form.endsAt)).toISOString(),
      };
      if (editing) {
        await adminFetch(`/api/admin/challenges/${editing.id}`, { method: 'PATCH', body: payload });
        pushToast('success', 'Challenge updated.');
      } else {
        await adminFetch('/api/admin/challenges', { method: 'POST', body: payload });
        pushToast('success', 'Challenge created.');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await adminFetch(`/api/admin/challenges/${deleteTarget.id}`, { method: 'DELETE' });
      pushToast('success', 'Challenge deleted.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Daily Challenges"
        description="Schedule featured daily challenges, configure difficulty and rewards, and track completions."
        actions={
          canManage && (
            <AdminButton onClick={() => openModal()} disabled={games.length === 0}>
              <Plus className="h-4 w-4" />
              New Challenge
            </AdminButton>
          )
        }
      />

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}
      {loading && <LoadingPanel label="Loading challenges..." />}

      {!loading && challenges.length === 0 && (
        <EmptyPanel
          title="No daily challenges scheduled"
          description={
            games.length === 0
              ? 'Add at least one game before creating a daily challenge.'
              : 'Create your first daily challenge to boost player retention.'
          }
        />
      )}

      {!loading && challenges.length > 0 && (
        <div className="adm-card overflow-hidden">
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
                <th className="px-4 py-3">Challenge</th>
                <th className="px-3 py-3">Game</th>
                <th className="px-3 py-3">Window</th>
                <th className="px-3 py-3">Difficulty</th>
                <th className="px-3 py-3">Participation</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--adm-border)' }}>
              {challenges.map((ch) => (
                <tr key={ch.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{ch.title}</p>
                    <p className="text-[11px]" style={{ color: 'var(--adm-text-subtle)' }}>
                      Reward: {ch.rewardLabel} · Slot: {ch.slotKey}
                    </p>
                  </td>
                  <td className="px-3 py-3">{ch.gameTitle || ch.gameId}</td>
                  <td className="px-3 py-3 text-[11px]">
                    {new Date(ch.startsAt).toLocaleDateString()} → {new Date(ch.endsAt).toLocaleDateString()}
                  </td>
                  <td className="px-3 py-3 capitalize">{ch.difficulty}</td>
                  <td className="adm-tabular px-3 py-3">
                    {ch.completionCount ?? 0} / {ch.participationCount ?? 0} completed
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge
                      label={ch.status}
                      tone={ch.status === 'published' ? 'success' : ch.status === 'scheduled' ? 'accent' : 'neutral'}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    {canManage && (
                      <div className="inline-flex gap-1">
                        <button type="button" onClick={() => openModal(ch)} className="p-1.5 cursor-pointer">
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(ch)}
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
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="adm-card w-full max-w-lg p-5 text-xs">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4" style={{ color: 'var(--adm-accent)' }} />
                <h2 className="text-sm font-bold">{editing ? 'Edit Challenge' : 'Create Challenge'}</h2>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="mb-1 block font-semibold">Challenge Title *</label>
                <input
                  required
                  value={form.title ?? ''}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  className="adm-input w-full px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold">Associated Game *</label>
                  <select
                    required
                    value={form.gameId ?? ''}
                    onChange={(e) => setForm((p) => ({ ...p, gameId: e.target.value }))}
                    className="adm-input w-full px-3 py-2"
                  >
                    {games.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Difficulty</label>
                  <select
                    value={form.difficulty ?? 'medium'}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, difficulty: e.target.value as DailyChallenge['difficulty'] }))
                    }
                    className="adm-input w-full px-3 py-2"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                    <option value="expert">Expert</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Starts At *</label>
                  <input
                    type="datetime-local"
                    required
                    value={form.startsAt ?? ''}
                    onChange={(e) => setForm((p) => ({ ...p, startsAt: e.target.value }))}
                    className="adm-input w-full px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Ends At *</label>
                  <input
                    type="datetime-local"
                    required
                    value={form.endsAt ?? ''}
                    onChange={(e) => setForm((p) => ({ ...p, endsAt: e.target.value }))}
                    className="adm-input w-full px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Reward Label</label>
                  <input
                    value={form.rewardLabel ?? '100 XP'}
                    onChange={(e) => setForm((p) => ({ ...p, rewardLabel: e.target.value }))}
                    className="adm-input w-full px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Status</label>
                  <select
                    value={form.status ?? 'draft'}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, status: e.target.value as DailyChallenge['status'] }))
                    }
                    className="adm-input w-full px-3 py-2"
                  >
                    <option value="draft">Draft</option>
                    <option value="scheduled">Scheduled</option>
                    <option value="published">Published</option>
                    <option value="ended">Ended</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Instructions</label>
                <textarea
                  rows={2}
                  value={form.instructions ?? ''}
                  onChange={(e) => setForm((p) => ({ ...p, instructions: e.target.value }))}
                  className="adm-input w-full px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <AdminButton type="button" variant="secondary" onClick={() => setModalOpen(false)}>
                  Cancel
                </AdminButton>
                <AdminButton type="submit" loading={saving}>
                  Save Challenge
                </AdminButton>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Challenge?"
        description={`Remove "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
