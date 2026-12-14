import React, { useEffect, useState } from 'react';
import { Users, Map, Wheat, Landmark, Compass, Wallet } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import { apiRequest } from '../../lib/api';
import { formatINR } from '../../lib/exportUtils';
import { StatCard, SkeletonGrid, Badge } from '../../components/ui/Primitives';

export function AdminDashboard() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/admin/dashboard').then(setData).finally(() => setLoading(false));
  }, []);

  if (loading) return <SkeletonGrid count={4} />;

  const s = data?.stats || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Administrator System Analytics</h1>
        <p className="text-sm text-stone-500">System-wide overview across farmers, fields, crop cycles, schemes, and activity.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Registered Farmers" value={s.total_farmers || 0} subtext={`${s.active_farmers || 0} active`} icon={<Users className="h-5 w-5" />} tone="emerald" />
        <StatCard label="Total Managed Land" value={`${Number(s.total_land_acres || 0).toFixed(1)} Ac`} subtext={`${s.total_fields || 0} agricultural fields`} icon={<Map className="h-5 w-5" />} tone="sky" />
        <StatCard label="Active Crop Cycles" value={s.active_crop_cycles || 0} subtext={`${s.active_rules || 0} recommendation rules`} icon={<Wheat className="h-5 w-5" />} tone="amber" />
        <StatCard label="Active Schemes" value={s.active_schemes || 0} icon={<Landmark className="h-5 w-5" />} tone="emerald" />
        <StatCard label="System Recorded Revenue" value={formatINR(s.system_revenue)} icon={<Compass className="h-5 w-5" />} tone="emerald" />
        <StatCard label="System Recorded Expenses" value={formatINR(s.system_expenses)} icon={<Wallet className="h-5 w-5" />} tone="rose" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
          <h3 className="text-base font-bold">Cultivated Area by Crop (Acres)</h3>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.crop_distribution || []}>
                <XAxis dataKey="crop_name" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Bar dataKey="area_acres" fill="#15803d" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
          <h3 className="text-base font-bold">Recent System Activity</h3>
          <div className="mt-4 space-y-2.5">
            {(data?.recent_audit_logs || []).map((log: any) => (
              <div key={log.id} className="flex items-center justify-between border-b border-stone-100 pb-2 text-xs last:border-0 dark:border-stone-800">
                <div>
                  <span className="font-bold">{log.action}</span> • {log.details}
                  <p className="text-stone-400">{log.user_email} ({log.user_role})</p>
                </div>
                <Badge variant="gray">{log.entity_type}</Badge>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
