import { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  DollarSign,
  Eye,
  FileEdit,
  Gamepad2,
  Globe,
  Play,
  RefreshCw,
  Users,
} from 'lucide-react';
import type { DashboardOverview } from '@arcadex/types';
import { adminFetch } from '@/lib/admin/apiClient';
import {
  AdminButton,
  EmptyPanel,
  ErrorBanner,
  LoadingPanel,
  PageHeader,
  StatusBadge,
} from '../AdminUi';

const CHART_COLORS = ['#7856FF', '#10B981', '#F59E0B', '#3B82F6', '#EC4899'];

export default function DashboardPage({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const [preset, setPreset] = useState<'today' | '7d' | '30d' | '90d' | 'custom'>('30d');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs =
        preset === 'custom' && fromDate && toDate
          ? `?preset=custom&from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`
          : `?preset=${preset === 'custom' ? '30d' : preset}`;
      const res = await adminFetch<DashboardOverview>(`/api/admin/analytics/overview${qs}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, [preset, fromDate, toDate]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Overview"
        description="Real-time metrics calculated from PostgreSQL, game sessions, and ad events."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {(['today', '7d', '30d', '90d', 'custom'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPreset(p)}
                className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold uppercase cursor-pointer"
                style={{
                  borderColor: preset === p ? 'var(--adm-accent)' : 'var(--adm-border)',
                  backgroundColor: preset === p ? 'var(--adm-accent-soft)' : 'var(--adm-surface)',
                  color: preset === p ? 'var(--adm-accent)' : 'var(--adm-text-muted)',
                }}
              >
                {p}
              </button>
            ))}
            {preset === 'custom' && (
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="adm-input px-2 py-1 text-xs"
                />
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="adm-input px-2 py-1 text-xs"
                />
              </div>
            )}
            <AdminButton variant="secondary" size="sm" onClick={() => void load()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </AdminButton>
          </div>
        }
      />

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}
      {loading && !data && <LoadingPanel label="Fetching real-time platform analytics..." />}

      {data && (
        <>
          {/* Integration Availability Strip */}
          {(!data.integrations.r2Bound || data.integrations.adProviderStatus === 'not_connected') && (
            <div className="adm-card flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  label={`Supabase: ${data.integrations.supabaseConfigured ? 'Connected' : 'Unavailable'}`}
                  tone={data.integrations.supabaseConfigured ? 'success' : 'danger'}
                />
                <StatusBadge
                  label={`Cloudflare R2: ${data.integrations.r2Bound ? 'Bound' : 'Not Bound'}`}
                  tone={data.integrations.r2Bound ? 'success' : 'warn'}
                />
                <StatusBadge
                  label={`Ad Provider (${data.integrations.adProviderName}): ${data.integrations.adProviderStatus.replace('_', ' ')}`}
                  tone={data.integrations.adProviderStatus === 'active' ? 'success' : 'neutral'}
                />
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/admin/settings')}
                className="font-semibold underline cursor-pointer"
                style={{ color: 'var(--adm-accent)' }}
              >
                Check integrations
              </button>
            </div>
          )}

          {/* 9 KPI Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              { label: 'Total Games', value: data.kpis.totalGames, icon: Gamepad2 },
              { label: 'Published Games', value: data.kpis.publishedGames, icon: Globe },
              { label: 'Draft Games', value: data.kpis.draftGames, icon: FileEdit },
              { label: 'Registered Users', value: data.kpis.totalUsers, icon: Users },
              { label: 'Visitors (Range)', value: data.kpis.totalVisitors, icon: Eye },
              { label: 'Total Game Plays', value: data.kpis.totalPlays, icon: Play },
              { label: "Today's Plays", value: data.kpis.todayPlays, icon: Activity },
              { label: 'Game Sessions', value: data.kpis.totalSessions, icon: Activity },
              {
                label: 'Est. Ad Revenue',
                value:
                  data.kpis.reportedAdRevenueUsd !== null
                    ? `$${data.kpis.reportedAdRevenueUsd.toFixed(2)}`
                    : data.kpis.estimatedAdRevenueUsd !== null
                      ? `~$${data.kpis.estimatedAdRevenueUsd.toFixed(2)}`
                      : 'Unavailable',
                icon: DollarSign,
              },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div key={kpi.label} className="adm-card p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium" style={{ color: 'var(--adm-text-muted)' }}>
                      {kpi.label}
                    </span>
                    <Icon className="h-3.5 w-3.5" style={{ color: 'var(--adm-text-subtle)' }} />
                  </div>
                  <p className="adm-tabular mt-2 text-xl font-bold">
                    {typeof kpi.value === 'number' ? kpi.value.toLocaleString() : kpi.value}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Primary Time-Series Charts */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="adm-card p-4 sm:p-5">
              <h2 className="text-sm font-bold">Visitors & New vs Returning</h2>
              <p className="mb-4 text-xs" style={{ color: 'var(--adm-text-muted)' }}>
                Daily unique visitors split by returning vs first-time sessions
              </p>
              {data.series.length === 0 ? (
                <EmptyPanel
                  title="No visitor telemetry yet"
                  description="Visitor trends populate automatically once public portal traffic is recorded."
                />
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.series}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--adm-border)" />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--adm-text-subtle)' }} />
                      <YAxis tick={{ fontSize: 11, fill: 'var(--adm-text-subtle)' }} />
                      <Tooltip />
                      <Area type="monotone" dataKey="newVisitors" name="New" stroke="#7856FF" fill="#7856FF" fillOpacity={0.2} />
                      <Area type="monotone" dataKey="returningVisitors" name="Returning" stroke="#10B981" fill="#10B981" fillOpacity={0.2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="adm-card p-4 sm:p-5">
              <h2 className="text-sm font-bold">Game Plays & Ad Revenue Over Time</h2>
              <p className="mb-4 text-xs" style={{ color: 'var(--adm-text-muted)' }}>
                Recorded game launches and provider/estimated ad revenue
              </p>
              {data.series.length === 0 ? (
                <EmptyPanel
                  title="No play sessions yet"
                  description="Charts populate once players launch published HTML5 games."
                />
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.series}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--adm-border)" />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--adm-text-subtle)' }} />
                      <YAxis tick={{ fontSize: 11, fill: 'var(--adm-text-subtle)' }} />
                      <Tooltip />
                      <Bar dataKey="plays" name="Game Plays" fill="#7856FF" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Breakdowns: Top Games, Categories, Devices, Countries */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="adm-card p-4 sm:p-5">
              <h2 className="mb-3 text-sm font-bold">Most Played Games</h2>
              {data.topGames.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>
                  No games added yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {data.topGames.slice(0, 6).map((g) => (
                    <div key={g.id} className="flex items-center justify-between text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{g.title}</p>
                        <p className="text-[11px]" style={{ color: 'var(--adm-text-subtle)' }}>
                          {g.categoryName}
                        </p>
                      </div>
                      <span className="adm-tabular font-bold">{g.plays.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="adm-card p-4 sm:p-5">
              <h2 className="mb-3 text-sm font-bold">Top Categories</h2>
              <div className="space-y-2.5">
                {data.topCategories.slice(0, 6).map((c) => (
                  <div key={c.id} className="flex items-center justify-between text-xs">
                    <span>
                      {c.name}{' '}
                      <span style={{ color: 'var(--adm-text-subtle)' }}>({c.gameCount})</span>
                    </span>
                    <span className="adm-tabular font-bold">{c.plays.toLocaleString()} plays</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="adm-card p-4 sm:p-5">
              <h2 className="mb-3 text-sm font-bold">Devices & Countries</h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="mb-1 text-[11px] font-semibold" style={{ color: 'var(--adm-text-muted)' }}>
                    Devices
                  </p>
                  {data.devices.length === 0 ? (
                    <p className="text-xs" style={{ color: 'var(--adm-text-subtle)' }}>
                      No data
                    </p>
                  ) : (
                    <div className="h-32">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={data.devices} dataKey="count" nameKey="name" innerRadius={22} outerRadius={44}>
                            {data.devices.map((_, idx) => (
                              <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
                <div>
                  <p className="mb-1 text-[11px] font-semibold" style={{ color: 'var(--adm-text-muted)' }}>
                    Top Countries
                  </p>
                  {data.countries.length === 0 ? (
                    <p className="text-xs" style={{ color: 'var(--adm-text-subtle)' }}>
                      No data
                    </p>
                  ) : (
                    <div className="space-y-1 text-xs">
                      {data.countries.slice(0, 5).map((ct) => (
                        <div key={ct.code} className="flex justify-between">
                          <span>{ct.code}</span>
                          <span className="adm-tabular font-semibold">{ct.count}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Recent Activity */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="adm-card p-4">
              <h2 className="mb-3 text-sm font-bold">Recently Published Games</h2>
              {data.recent.publishedGames.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>
                  No published games yet.
                </p>
              ) : (
                <div className="space-y-2 text-xs">
                  {data.recent.publishedGames.map((g) => (
                    <div key={g.id} className="flex items-center justify-between">
                      <span className="truncate font-medium">{g.title}</span>
                      <StatusBadge label="published" tone="success" />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="adm-card p-4">
              <h2 className="mb-3 text-sm font-bold">Latest Game Uploads</h2>
              {data.recent.uploads.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>
                  No ZIP builds uploaded yet.
                </p>
              ) : (
                <div className="space-y-2 text-xs">
                  {data.recent.uploads.map((u) => (
                    <div key={u.id} className="flex items-center justify-between gap-2">
                      <span className="truncate">v{u.version}</span>
                      <StatusBadge
                        label={u.validationStatus}
                        tone={u.validationStatus === 'passed' ? 'success' : 'danger'}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="adm-card p-4">
              <h2 className="mb-3 text-sm font-bold">Recent Admin Actions</h2>
              {data.recent.adminActions.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>
                  No actions logged yet.
                </p>
              ) : (
                <div className="space-y-2 text-xs">
                  {data.recent.adminActions.slice(0, 5).map((a) => (
                    <div key={a.id} className="flex items-center justify-between gap-2">
                      <span className="truncate font-mono text-[11px]">{a.action}</span>
                      <span className="shrink-0 text-[11px]" style={{ color: 'var(--adm-text-subtle)' }}>
                        {a.adminEmail?.split('@')[0] || 'system'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
