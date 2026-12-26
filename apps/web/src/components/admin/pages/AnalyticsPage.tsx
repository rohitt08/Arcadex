import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { adminDownloadCsv, adminFetch } from '@/lib/admin/apiClient';
import {
  AdminButton,
  EmptyPanel,
  ErrorBanner,
  LoadingPanel,
  PageHeader,
  StatusBadge,
  useToast,
} from '../AdminUi';

interface GameAnalyticsRow {
  id: string;
  title: string;
  slug: string;
  status: string;
  totalPlays: number;
  periodSessions: number;
  uniquePlayers: number;
  avgDurationSeconds: number;
  sessionsPerVisitor: number;
  completionRate: number;
  returnRate: number;
  adImpressions: number;
}

export default function AnalyticsPage() {
  const { pushToast } = useToast();
  const [preset, setPreset] = useState('30d');
  const [rows, setRows] = useState<GameAnalyticsRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminFetch<{ games: GameAnalyticsRow[] }>(
        `/api/admin/analytics/games?preset=${preset}`,
      );
      setRows(res.games);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [preset]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleExport = async () => {
    try {
      await adminDownloadCsv(
        `/api/admin/analytics/reports?preset=${preset}&format=csv`,
        `arcadex-report-${preset}.csv`,
      );
      pushToast('success', 'CSV report downloaded.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Export failed.');
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Analytics & Reports"
        description="Per-game engagement, session duration, level completion, return rate, and CSV exports."
        actions={
          <div className="flex items-center gap-2">
            <select
              value={preset}
              onChange={(e) => setPreset(e.target.value)}
              className="adm-input px-2.5 py-1.5 text-xs"
            >
              <option value="today">Today</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
            </select>
            <AdminButton size="sm" variant="secondary" onClick={() => void handleExport()}>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </AdminButton>
          </div>
        }
      />

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}
      {loading && <LoadingPanel label="Calculating game analytics..." />}

      {!loading && rows.length === 0 && (
        <EmptyPanel
          title="No game analytics available"
          description="Add games and collect play sessions to analyze per-title performance."
        />
      )}

      {!loading && rows.length > 0 && (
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
                  <th className="px-4 py-3">Game</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Total Plays</th>
                  <th className="px-3 py-3">Sessions</th>
                  <th className="px-3 py-3">Unique</th>
                  <th className="px-3 py-3">Avg Duration</th>
                  <th className="px-3 py-3">Completion</th>
                  <th className="px-3 py-3">Return Rate</th>
                  <th className="px-4 py-3">Ad Impr.</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--adm-border)' }}>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-semibold">{r.title}</td>
                    <td className="px-3 py-3">
                      <StatusBadge label={r.status} tone={r.status === 'published' ? 'success' : 'neutral'} />
                    </td>
                    <td className="adm-tabular px-3 py-3">{r.totalPlays.toLocaleString()}</td>
                    <td className="adm-tabular px-3 py-3">{r.periodSessions.toLocaleString()}</td>
                    <td className="adm-tabular px-3 py-3">{r.uniquePlayers.toLocaleString()}</td>
                    <td className="adm-tabular px-3 py-3">{r.avgDurationSeconds}s</td>
                    <td className="adm-tabular px-3 py-3">{r.completionRate}%</td>
                    <td className="adm-tabular px-3 py-3">{r.returnRate}%</td>
                    <td className="adm-tabular px-4 py-3">{r.adImpressions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
