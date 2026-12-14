import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Wallet, TrendingUp, Sprout } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend } from 'recharts';
import { apiRequest } from '../../lib/api';
import { formatINR } from '../../lib/exportUtils';
import { useToast } from '../../context/ToastContext';
import { Badge, Modal, StatCard } from '../../components/ui/Primitives';

const EXPENSE_CATEGORIES = [
  'Seeds',
  'Agricultural Supplies',
  'Labour',
  'Transportation',
  'Machinery',
  'Irrigation',
  'Electricity',
  'Other',
];

export function FinancePage() {
  const { toast } = useToast();
  const [data, setData] = useState<any>({ summary: {}, expenses: [], income: [], harvests: [], monthly: [], seasonal: [] });
  const [tab, setTab] = useState<'expenses' | 'income' | 'harvests'>('expenses');
  const [expModal, setExpModal] = useState(false);
  const [incModal, setIncModal] = useState(false);
  const [harvModal, setHarvModal] = useState(false);

  const [expForm, setExpForm] = useState({
    category: 'Seeds',
    title: '',
    amount: '',
    expense_date: new Date().toISOString().slice(0, 10),
    season: 'Kharif',
    payment_method: 'UPI',
    notes: '',
  });
  const [incForm, setIncForm] = useState({
    crop_name: 'Paddy',
    quantity_sold_quintals: '',
    price_per_quintal: '',
    buyer_name: 'Warangal Mandi',
    sale_date: new Date().toISOString().slice(0, 10),
    season: 'Kharif',
    notes: '',
  });
  const [harvForm, setHarvForm] = useState({
    crop_name: 'Paddy',
    harvest_date: new Date().toISOString().slice(0, 10),
    quantity_quintals: '',
    quality_grade: 'Grade A',
    storage_location: 'On-Farm Storage',
    moisture_pct: '12.5',
    season: 'Kharif',
    notes: '',
  });

  const load = () => apiRequest('/finance/overview').then(setData);

  useEffect(() => {
    load();
  }, []);

  const addExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/expenses', {
        method: 'POST',
        body: JSON.stringify({ ...expForm, amount: parseFloat(expForm.amount) }),
      });
      toast('Expense saved', 'success');
      setExpModal(false);
      setExpForm({ ...expForm, title: '', amount: '' });
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const addIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/income', {
        method: 'POST',
        body: JSON.stringify({
          ...incForm,
          quantity_sold_quintals: parseFloat(incForm.quantity_sold_quintals),
          price_per_quintal: parseFloat(incForm.price_per_quintal),
        }),
      });
      toast('Harvest sale recorded', 'success');
      setIncModal(false);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const addHarvest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/harvests', {
        method: 'POST',
        body: JSON.stringify({
          ...harvForm,
          quantity_quintals: parseFloat(harvForm.quantity_quintals),
          moisture_pct: parseFloat(harvForm.moisture_pct),
        }),
      });
      toast('Harvest record saved', 'success');
      setHarvModal(false);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const delExpense = async (id: number) => {
    await apiRequest(`/expenses/${id}`, { method: 'DELETE' });
    toast('Expense deleted', 'success');
    load();
  };

  const delIncome = async (id: number) => {
    await apiRequest(`/income/${id}`, { method: 'DELETE' });
    toast('Income deleted', 'success');
    load();
  };

  const s = data.summary || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Expense, Harvest & Income Management</h1>
          <p className="text-sm text-stone-500">Net Profit = Total Revenue − Total Expenses, with monthly & seasonal reports.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setExpModal(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700">
            <Plus className="h-4 w-4" /> Add Expense
          </button>
          <button onClick={() => setHarvModal(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700">
            <Plus className="h-4 w-4" /> Log Harvest
          </button>
          <button onClick={() => setIncModal(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800">
            <Plus className="h-4 w-4" /> Record Sale
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total Revenue" value={formatINR(s.total_revenue)} icon={<TrendingUp className="h-5 w-5" />} tone="emerald" />
        <StatCard label="Total Expenses" value={formatINR(s.total_expenses)} icon={<Wallet className="h-5 w-5" />} tone="rose" />
        <StatCard label="Net Profit" value={formatINR(s.net_profit)} icon={<Sprout className="h-5 w-5" />} tone={Number(s.net_profit) >= 0 ? 'emerald' : 'rose'} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
          <h3 className="text-base font-bold">Monthly Revenue vs Expenses</h3>
          <div className="mt-4 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthly || []}>
                <XAxis dataKey="month" fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip formatter={(v: any) => formatINR(v)} />
                <Legend />
                <Bar dataKey="revenue" fill="#15803d" name="Revenue" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expenses" fill="#e11d48" name="Expenses" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
          <h3 className="text-base font-bold">Seasonal Profit & Loss Summary</h3>
          <div className="mt-4 space-y-3">
            {(data.seasonal || []).map((sea: any) => (
              <div key={sea.season} className="flex items-center justify-between rounded-xl border border-stone-100 p-3.5 dark:border-stone-800">
                <div>
                  <p className="font-bold">{sea.season} Season</p>
                  <p className="text-xs text-stone-500">Revenue: {formatINR(sea.revenue)} • Expenses: {formatINR(sea.expenses)}</p>
                </div>
                <span className={`text-sm font-extrabold ${sea.net_profit >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600'}`}>
                  {formatINR(sea.net_profit)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-stone-200 dark:border-stone-800">
        {(['expenses', 'income', 'harvests'] as const).map((k) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-4 py-2 text-sm font-bold capitalize border-b-2 transition ${
              tab === k ? 'border-emerald-700 text-emerald-700 dark:text-emerald-400' : 'border-transparent text-stone-500'
            }`}
          >
            {k}
          </button>
        ))}
      </div>

      {tab === 'expenses' && (
        <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500 dark:border-stone-800 dark:bg-stone-800/60">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Season</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {(data.expenses || []).map((e: any) => (
                <tr key={e.id}>
                  <td className="px-4 py-3">{e.expense_date}</td>
                  <td className="px-4 py-3 font-semibold">{e.title}</td>
                  <td className="px-4 py-3"><Badge variant="gray">{e.category}</Badge></td>
                  <td className="px-4 py-3">{e.season}</td>
                  <td className="px-4 py-3 font-bold text-rose-600">{formatINR(e.amount)}</td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => delExpense(e.id)} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'income' && (
        <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500 dark:border-stone-800 dark:bg-stone-800/60">
              <tr>
                <th className="px-4 py-3">Sale Date</th>
                <th className="px-4 py-3">Crop</th>
                <th className="px-4 py-3">Qty (Q)</th>
                <th className="px-4 py-3">Price / Q</th>
                <th className="px-4 py-3">Buyer</th>
                <th className="px-4 py-3">Total Revenue</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {(data.income || []).map((inc: any) => (
                <tr key={inc.id}>
                  <td className="px-4 py-3">{inc.sale_date}</td>
                  <td className="px-4 py-3 font-semibold">{inc.crop_name}</td>
                  <td className="px-4 py-3">{inc.quantity_sold_quintals}</td>
                  <td className="px-4 py-3">{formatINR(inc.price_per_quintal)}</td>
                  <td className="px-4 py-3">{inc.buyer_name}</td>
                  <td className="px-4 py-3 font-bold text-emerald-700 dark:text-emerald-400">{formatINR(inc.total_amount)}</td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => delIncome(inc.id)} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'harvests' && (
        <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500 dark:border-stone-800 dark:bg-stone-800/60">
              <tr>
                <th className="px-4 py-3">Harvest Date</th>
                <th className="px-4 py-3">Crop</th>
                <th className="px-4 py-3">Quantity (Q)</th>
                <th className="px-4 py-3">Grade</th>
                <th className="px-4 py-3">Storage</th>
                <th className="px-4 py-3">Season</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {(data.harvests || []).map((h: any) => (
                <tr key={h.id}>
                  <td className="px-4 py-3">{h.harvest_date}</td>
                  <td className="px-4 py-3 font-semibold">{h.crop_name}</td>
                  <td className="px-4 py-3 font-bold">{h.quantity_quintals} Q</td>
                  <td className="px-4 py-3"><Badge variant="green">{h.quality_grade}</Badge></td>
                  <td className="px-4 py-3">{h.storage_location}</td>
                  <td className="px-4 py-3">{h.season}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modals */}
      <Modal open={expModal} title="Add Agricultural Expense" onClose={() => setExpModal(false)}>
        <form onSubmit={addExpense} className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label className="text-xs font-semibold uppercase text-stone-500">Expense Title</label>
            <input required value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} placeholder="e.g., Urea & DAP Basal Dose" className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Category</label>
            <select value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800">
              {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Amount (INR)</label>
            <input required type="number" step="1" min="1" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Date</label>
            <input required type="date" value={expForm.expense_date} onChange={(e) => setExpForm({ ...expForm, expense_date: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Season</label>
            <select value={expForm.season} onChange={(e) => setExpForm({ ...expForm, season: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800">
              <option>Kharif</option><option>Rabi</option><option>Zaid</option>
            </select>
          </div>
          <div className="col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setExpModal(false)} className="rounded-xl border border-stone-300 px-4 py-2 text-sm dark:border-stone-700">Cancel</button>
            <button type="submit" className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white">Save Expense</button>
          </div>
        </form>
      </Modal>

      <Modal open={incModal} title="Record Harvest Sale / Income" onClose={() => setIncModal(false)}>
        <form onSubmit={addIncome} className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Crop Name</label>
            <input required value={incForm.crop_name} onChange={(e) => setIncForm({ ...incForm, crop_name: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Buyer / Mandi</label>
            <input required value={incForm.buyer_name} onChange={(e) => setIncForm({ ...incForm, buyer_name: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Quantity Sold (Quintals)</label>
            <input required type="number" step="0.1" value={incForm.quantity_sold_quintals} onChange={(e) => setIncForm({ ...incForm, quantity_sold_quintals: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Price per Quintal (INR)</label>
            <input required type="number" step="1" value={incForm.price_per_quintal} onChange={(e) => setIncForm({ ...incForm, price_per_quintal: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Sale Date</label>
            <input required type="date" value={incForm.sale_date} onChange={(e) => setIncForm({ ...incForm, sale_date: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Season</label>
            <select value={incForm.season} onChange={(e) => setIncForm({ ...incForm, season: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800">
              <option>Kharif</option><option>Rabi</option><option>Zaid</option>
            </select>
          </div>
          <div className="col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setIncModal(false)} className="rounded-xl border border-stone-300 px-4 py-2 text-sm dark:border-stone-700">Cancel</button>
            <button type="submit" className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white">Save Sale</button>
          </div>
        </form>
      </Modal>

      <Modal open={harvModal} title="Log Harvest Record" onClose={() => setHarvModal(false)}>
        <form onSubmit={addHarvest} className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Crop Name</label>
            <input required value={harvForm.crop_name} onChange={(e) => setHarvForm({ ...harvForm, crop_name: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Harvest Date</label>
            <input required type="date" value={harvForm.harvest_date} onChange={(e) => setHarvForm({ ...harvForm, harvest_date: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Quantity (Quintals)</label>
            <input required type="number" step="0.1" value={harvForm.quantity_quintals} onChange={(e) => setHarvForm({ ...harvForm, quantity_quintals: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Quality Grade</label>
            <select value={harvForm.quality_grade} onChange={(e) => setHarvForm({ ...harvForm, quality_grade: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800">
              <option>Grade A</option><option>Grade B</option><option>FAQ (Fair Average)</option>
            </select>
          </div>
          <div className="col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setHarvModal(false)} className="rounded-xl border border-stone-300 px-4 py-2 text-sm dark:border-stone-700">Cancel</button>
            <button type="submit" className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-bold text-white">Save Harvest</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
