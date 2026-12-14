import React, { useEffect, useState } from 'react';
import { Search, TrendingUp } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip } from 'recharts';
import { apiRequest } from '../../lib/api';
import { formatINR } from '../../lib/exportUtils';
import { Badge } from '../../components/ui/Primitives';

export function MarketPricesPage() {
  const [data, setData] = useState<any>({ items: [], trends: [], notice: '' });
  const [search, setSearch] = useState('');
  const [cropFilter, setCropFilter] = useState('');

  useEffect(() => {
    apiRequest(`/market-prices?search=${encodeURIComponent(search)}&crop=${encodeURIComponent(cropFilter)}`).then(setData);
  }, [search, cropFilter]);

  const trendCrop = cropFilter || 'Paddy';
  const chartData = (data.trends || []).filter((t: any) => t.crop_name === trendCrop);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Agricultural Market Prices (INR / Quintal)</h1>
        <p className="text-sm text-stone-500">{data.notice}</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search crop or market yard..." className="w-full rounded-xl border border-stone-300 bg-white pl-9 pr-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900" />
        </div>
        <select value={cropFilter} onChange={(e) => setCropFilter(e.target.value)} className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900">
          <option value="">All Crops (Trend: Paddy)</option>
          {['Paddy', 'Cotton', 'Maize', 'Chilli', 'Groundnut', 'Tomato', 'Wheat', 'Pulses', 'Sugarcane', 'Banana'].map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>

      {chartData.length > 0 && (
        <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
          <h2 className="text-base font-bold flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-emerald-700" /> Historical Modal Price Trend — {trendCrop}
          </h2>
          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <XAxis dataKey="price_date" fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip formatter={(v: any) => formatINR(v)} />
                <Line type="monotone" dataKey="modal_price" stroke="#15803d" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-xs dark:border-stone-800 dark:bg-stone-900">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500 dark:border-stone-800 dark:bg-stone-800/60">
            <tr>
              <th className="px-4 py-3">Crop</th>
              <th className="px-4 py-3">Market Yard</th>
              <th className="px-4 py-3">Min</th>
              <th className="px-4 py-3">Modal</th>
              <th className="px-4 py-3">Max</th>
              <th className="px-4 py-3">Updated</th>
              <th className="px-4 py-3">Data Source</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
            {(data.items || []).map((m: any) => (
              <tr key={m.id}>
                <td className="px-4 py-3 font-bold">{m.crop_name} <span className="text-xs font-normal text-stone-500">({m.variety})</span></td>
                <td className="px-4 py-3">{m.market_location}, {m.state}</td>
                <td className="px-4 py-3">{formatINR(m.min_price_per_quintal)}</td>
                <td className="px-4 py-3 font-bold text-emerald-700 dark:text-emerald-400">{formatINR(m.modal_price_per_quintal)}</td>
                <td className="px-4 py-3">{formatINR(m.max_price_per_quintal)}</td>
                <td className="px-4 py-3">{m.price_date}</td>
                <td className="px-4 py-3"><Badge variant="amber">{m.source_label}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
