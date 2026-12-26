import { useCallback, useEffect, useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import type { Game } from '@arcadex/types';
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

interface LeaderboardRow {
  id: string;
  game_id: string;
  user_id: string;
  score: number;
  is_flagged: boolean;
  flag_reason: string;
  created_at: string;
  games: { title: string; slug: string } | null;
  profiles: { username: string; display_name: string } | null;
}

export default function LeaderboardsPage() {
  const { hasPermission } = useAdminAuth();
  const { pushToast } = useToast();
  const canManage = hasPermission('leaderboards:manage');

  const [games, setGames] = useState<Game[]>([]);
  const [gameId, setGameId] = useState('');
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'all'>('all');
  const [scores, setScores] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ period, ...(gameId ? { gameId } : {}) });
      const [lRes, gRes] = await Promise.all([
        adminFetch<{ scores: LeaderboardRow[] }>(`/api/admin/leaderboards?${qs.toString()}`),
        adminFetch<{ games: Game[] }>('/api/admin/games?limit=100'),
      ]);
      setScores(lRes.scores);
      setGames(gRes.games);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load leaderboards.');
    } finally {
      setLoading(false);
    }
  }, [gameId, period]);

  useEffect(() => {
    void load();
  }, [load]);

  const removeScore = async (id: string) => {
    try {
      await adminFetch(`/api/admin/leaderboards/scores/${id}`, { method: 'DELETE' });
      pushToast('success', 'Score removed.');
      await load();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Remove failed.');
    }
  };

  const resetBoard = async () => {
    if (!gameId) return;
    try {
      await adminFetch('/api/admin/leaderboards/reset', { method: 'POST', body: { gameId } });
      pushToast('success', 'Leaderboard reset.');
      setResetOpen(false);
      await load();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Reset failed.');
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Leaderboards"
        description="Inspect daily, weekly, and all-time rankings; moderate suspicious scores or reset boards."
        actions={
          canManage &&
          gameId && (
            <AdminButton variant="danger" size="sm" onClick={() => setResetOpen(true)}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Game Leaderboard
            </AdminButton>
          )
        }
      />

      <div className="adm-card flex flex-wrap items-center gap-3 p-3.5">
        <select
          value={gameId}
          onChange={(e) => setGameId(e.target.value)}
          className="adm-input px-3 py-1.5 text-xs"
        >
          <option value="">All Games</option>
          {games.map((g) => (
            <option key={g.id} value={g.id}>
              {g.title}
            </option>
          ))}
        </select>
        <div className="flex gap-1.5">
          {(['daily', 'weekly', 'all'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold capitalize cursor-pointer"
              style={{
                borderColor: period === p ? 'var(--adm-accent)' : 'var(--adm-border)',
                backgroundColor: period === p ? 'var(--adm-accent-soft)' : 'var(--adm-surface)',
                color: period === p ? 'var(--adm-accent)' : 'var(--adm-text-muted)',
              }}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}
      {loading && <LoadingPanel label="Loading scores..." />}

      {!loading && scores.length === 0 && (
        <EmptyPanel
          title="No scores recorded yet"
          description="Server-validated scores submitted through @arcadex/game-sdk will appear here."
        />
      )}

      {!loading && scores.length > 0 && (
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
                <th className="px-4 py-3">Rank</th>
                <th className="px-3 py-3">Player</th>
                <th className="px-3 py-3">Game</th>
                <th className="px-3 py-3">Score</th>
                <th className="px-3 py-3">Validation</th>
                <th className="px-3 py-3">Submitted</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--adm-border)' }}>
              {scores.map((s, idx) => (
                <tr key={s.id}>
                  <td className="adm-tabular px-4 py-3 font-bold">#{idx + 1}</td>
                  <td className="px-3 py-3">{s.profiles?.display_name ?? s.profiles?.username ?? s.user_id.slice(0, 8)}</td>
                  <td className="px-3 py-3">{s.games?.title ?? s.game_id}</td>
                  <td className="adm-tabular px-3 py-3 font-bold">{Number(s.score).toLocaleString()}</td>
                  <td className="px-3 py-3">
                    <StatusBadge
                      label={s.is_flagged ? 'Flagged' : 'Verified'}
                      tone={s.is_flagged ? 'danger' : 'success'}
                    />
                  </td>
                  <td className="px-3 py-3" style={{ color: 'var(--adm-text-muted)' }}>
                    {new Date(s.created_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => void removeScore(s.id)}
                        className="p-1.5 cursor-pointer"
                        style={{ color: 'var(--adm-danger)' }}
                        title="Remove score"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={resetOpen}
        title="Reset Game Leaderboard?"
        description="This permanently removes all scores for the selected game."
        confirmLabel="Reset Leaderboard"
        onConfirm={() => void resetBoard()}
        onCancel={() => setResetOpen(false)}
      />
    </div>
  );
}
