import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { Badge } from '../../components/ui/Primitives';

export function AdminFarmersPage() {
  const { toast } = useToast();
  const [farmers, setFarmers] = useState<any[]>([]);
  const [search, setSearch] = useState('');

  const load = () => {
    apiRequest(`/admin/farmers?search=${encodeURIComponent(search)}`).then((r) => setFarmers(r.items || []));
  };

  useEffect(() => {
    load();
  }, [search]);

  const toggleStatus = async (id: number, current: boolean) => {
    await apiRequest(`/admin/farmers/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: !current }),
    });
    toast(`Farmer account ${!current ? 'activated' : 'deactivated'}`, 'success');
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Manage Farmer Accounts</h1>
          <p className="text-sm text-stone-500">View registered farmers, cultivated acreage, and toggle account status.</p>
        </div>
        <div className="relative min-w-[240px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or email..." className="w-full rounded-xl border border-stone-300 bg-white pl-9 pr-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900" />
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500 dark:border-stone-800 dark:bg-stone-800/60">
            <tr>
              <th className="px-4 py-3">Farmer</th>
              <th className="px-4 py-3">District / State</th>
              <th className="px-4 py-3">Fields</th>
              <th className="px-4 py-3">Land (Ac)</th>
              <th className="px-4 py-3">Language</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
            {farmers.map((f) => (
              <tr key={f.id}>
                <td className="px-4 py-3">
                  <p className="font-bold">{f.full_name}</p>
                  <p className="text-xs text-stone-500">{f.email} • {f.phone}</p>
                </td>
                <td className="px-4 py-3">{f.district || '—'}, {f.state}</td>
                <td className="px-4 py-3">{f.field_count}</td>
                <td className="px-4 py-3 font-medium">{Number(f.total_area_acres).toFixed(1)}</td>
                <td className="px-4 py-3 uppercase">{f.preferred_language}</td>
                <td className="px-4 py-3"><Badge variant={f.is_active ? 'green' : 'red'}>{f.is_active ? 'Active' : 'Suspended'}</Badge></td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => toggleStatus(f.id, f.is_active)}
                    className="rounded-xl border border-stone-300 px-3 py-1 text-xs font-semibold hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-800"
                  >
                    {f.is_active ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
