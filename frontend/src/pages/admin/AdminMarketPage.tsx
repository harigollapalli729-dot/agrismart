import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatINR } from '../../lib/exportUtils';
import { useToast } from '../../context/ToastContext';
import { Badge, Modal } from '../../components/ui/Primitives';

export function AdminMarketPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({
    crop_name: 'Paddy', variety: 'Sona Masoori', market_location: 'Warangal Mandi', state: 'Telangana',
    min_price_per_quintal: '2300', max_price_per_quintal: '2600', modal_price_per_quintal: '2450',
    source_label: 'Admin Verified Mandi Entry',
  });

  const load = () => apiRequest('/market-prices').then((r) => setItems(r.items || []));
  useEffect(() => { load(); }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/market-prices', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          min_price_per_quintal: parseFloat(form.min_price_per_quintal),
          max_price_per_quintal: parseFloat(form.max_price_per_quintal),
          modal_price_per_quintal: parseFloat(form.modal_price_per_quintal),
        }),
      });
      toast('Market price published', 'success');
      setModal(false);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleDelete = async (id: number) => {
    await apiRequest(`/admin/market-prices/${id}`, { method: 'DELETE' });
    toast('Price record removed', 'success');
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold">Manage Market Price Records</h1>
          <p className="text-sm text-stone-500">Update mandi benchmarks with explicit data source attribution.</p>
        </div>
        <button onClick={() => setModal(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white">
          <Plus className="h-4 w-4" /> Add Price Record
        </button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500 dark:border-stone-800 dark:bg-stone-800/60">
            <tr>
              <th className="px-4 py-3">Crop</th><th className="px-4 py-3">Market</th><th className="px-4 py-3">Min / Modal / Max</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Source</th><th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
            {items.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-3 font-bold">{m.crop_name}</td>
                <td className="px-4 py-3">{m.market_location}</td>
                <td className="px-4 py-3">{formatINR(m.min_price_per_quintal)} / <strong>{formatINR(m.modal_price_per_quintal)}</strong> / {formatINR(m.max_price_per_quintal)}</td>
                <td className="px-4 py-3">{m.price_date}</td>
                <td className="px-4 py-3"><Badge variant="amber">{m.source_label}</Badge></td>
                <td className="px-4 py-3 text-right">
                  <button onClick={() => handleDelete(m.id)} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={modal} title="Publish Market Price Record" onClose={() => setModal(false)}>
        <form onSubmit={handleSave} className="grid grid-cols-2 gap-3">
          <div><label className="text-xs font-semibold">Crop</label><input required value={form.crop_name} onChange={(e) => setForm({ ...form, crop_name: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" /></div>
          <div><label className="text-xs font-semibold">Market Yard</label><input required value={form.market_location} onChange={(e) => setForm({ ...form, market_location: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" /></div>
          <div><label className="text-xs font-semibold">Min Price (INR)</label><input required type="number" value={form.min_price_per_quintal} onChange={(e) => setForm({ ...form, min_price_per_quintal: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" /></div>
          <div><label className="text-xs font-semibold">Modal Price (INR)</label><input required type="number" value={form.modal_price_per_quintal} onChange={(e) => setForm({ ...form, modal_price_per_quintal: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" /></div>
          <div><label className="text-xs font-semibold">Max Price (INR)</label><input required type="number" value={form.max_price_per_quintal} onChange={(e) => setForm({ ...form, max_price_per_quintal: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" /></div>
          <div><label className="text-xs font-semibold">Source Label</label><input required value={form.source_label} onChange={(e) => setForm({ ...form, source_label: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" /></div>
          <div className="col-span-2 flex justify-end"><button type="submit" className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white">Save Price</button></div>
        </form>
      </Modal>
    </div>
  );
}
