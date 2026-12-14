import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Map, Wheat, Droplets, CloudSun, Wallet, TrendingUp, Sprout, ArrowUpRight, Clock
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell
} from 'recharts';
import { apiRequest } from '../../lib/api';
import { formatINR } from '../../lib/exportUtils';
import { StatCard, SkeletonGrid, Badge } from '../../components/ui/Primitives';
import { useLang } from '../../context/LangContext';

const CHART_COLORS = ['#15803d', '#0ea5e9', '#d97706', '#84cc16', '#f59e0b', '#059669'];

export function FarmerDashboard() {
  const { t } = useLang();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/dashboard/farmer')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <SkeletonGrid count={4} />
        <SkeletonGrid count={4} />
      </div>
    );
  }

  const s = data?.summary || {};
  const weather = data?.weather;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">{t.nav.dashboard}</h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            Live overview of your land, crops, weather, irrigation, and farm profit.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/farmer/recommendations" className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800">
            Run Crop Advisory
          </Link>
          <Link to="/farmer/finance" className="rounded-xl border border-stone-300 px-4 py-2 text-xs font-bold hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-800">
            Add Expense / Sale
          </Link>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t.dashboard.totalLand}
          value={`${Number(s.total_land_acres || 0).toFixed(1)} ${t.dashboard.acres}`}
          subtext={`${s.total_fields || 0} registered fields`}
          icon={<Map className="h-5 w-5" />}
          tone="emerald"
        />
        <StatCard
          label={t.dashboard.activeCrops}
          value={s.active_crops || 0}
          subtext={`${Number(s.total_harvest_quintals || 0).toFixed(1)} ${t.dashboard.quintals} harvested`}
          icon={<Wheat className="h-5 w-5" />}
          tone="amber"
        />
        <StatCard
          label={t.dashboard.upcomingIrrigation}
          value={s.upcoming_irrigations || 0}
          subtext="Scheduled active cycles"
          icon={<Droplets className="h-5 w-5" />}
          tone="sky"
        />
        <StatCard
          label={t.dashboard.weatherNow}
          value={weather ? `${weather.temperature_c}°C` : 'N/A'}
          subtext={weather ? `${weather.weather_condition} • ${weather.location_name}` : 'Check weather'}
          icon={<CloudSun className="h-5 w-5" />}
          tone="amber"
        />
      </div>

      {/* Financial KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label={t.dashboard.totalExpense}
          value={formatINR(s.total_expenditure)}
          subtext="Seeds, labour, irrigation & supplies"
          icon={<Wallet className="h-5 w-5" />}
          tone="rose"
        />
        <StatCard
          label={t.dashboard.totalRevenue}
          value={formatINR(s.total_revenue)}
          subtext="Recorded harvest & mandi sales"
          icon={<TrendingUp className="h-5 w-5" />}
          tone="emerald"
        />
        <StatCard
          label={t.dashboard.estimatedProfit}
          value={formatINR(s.estimated_profit)}
          subtext="Net Profit = Total Revenue − Total Expenses"
          icon={<Sprout className="h-5 w-5" />}
          tone={Number(s.estimated_profit) >= 0 ? 'emerald' : 'rose'}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
          <h3 className="text-base font-bold">Expenditure Breakdown by Category</h3>
          <div className="mt-4 h-64">
            {(data?.expense_breakdown || []).length === 0 ? (
              <p className="pt-20 text-center text-sm text-stone-400">No expenses recorded yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.expense_breakdown}
                    dataKey="amount"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    outerRadius={85}
                    label={({ category }) => category}
                  >
                    {data.expense_breakdown.map((_: any, idx: number) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: any) => formatINR(val)} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
          <h3 className="text-base font-bold">Harvest Yield Statistics (Quintals)</h3>
          <div className="mt-4 h-64">
            {(data?.harvest_statistics || []).length === 0 ? (
              <p className="pt-20 text-center text-sm text-stone-400">No harvest records yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.harvest_statistics}>
                  <XAxis dataKey="crop" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="quantity_quintals" fill="#15803d" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Bottom 3-column operational widgets */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Upcoming Irrigations */}
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold">{t.dashboard.upcomingIrrigation}</h3>
            <Link to="/farmer/irrigation" className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400">
              Manage
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {(data?.upcoming_irrigation_list || []).length === 0 ? (
              <p className="text-sm text-stone-400">No upcoming irrigation schedules.</p>
            ) : (
              data.upcoming_irrigation_list.map((item: any) => (
                <div key={item.id} className="flex items-center justify-between rounded-xl bg-stone-50 p-3 dark:bg-stone-800/60">
                  <div>
                    <p className="text-sm font-semibold">{item.title}</p>
                    <p className="text-xs text-stone-500">
                      {item.field_name} • {item.scheduled_date} at {item.scheduled_time}
                    </p>
                  </div>
                  <Badge variant="blue">{item.irrigation_method}</Badge>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Activities */}
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
          <h3 className="text-base font-bold">{t.dashboard.recentActivities}</h3>
          <div className="mt-4 space-y-3">
            {(data?.recent_activities || []).map((act: any, idx: number) => (
              <div key={idx} className="flex items-start gap-3 border-b border-stone-100 pb-2.5 last:border-0 dark:border-stone-800">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <div>
                  <p className="text-sm font-semibold">{act.title}</p>
                  <p className="text-xs text-stone-500">{act.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Seasonal Crop Recommendations */}
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold">{t.dashboard.seasonalRecs}</h3>
            <Link to="/farmer/recommendations" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400">
              Evaluate <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-4 space-y-2.5">
            {(data?.seasonal_recommendations || []).map((c: any) => (
              <div key={c.name} className="flex items-center justify-between rounded-xl border border-stone-100 p-3 dark:border-stone-800">
                <div>
                  <p className="text-sm font-bold">{c.name}</p>
                  <p className="text-xs text-stone-500">{c.category} • {c.duration_days} days</p>
                </div>
                <Badge variant="green">{c.season}</Badge>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
