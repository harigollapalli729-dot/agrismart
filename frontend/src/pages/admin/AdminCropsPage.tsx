import React, { useEffect, useState } from 'react';
import { Plus, Pencil } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { Badge, Modal } from '../../components/ui/Primitives';

export function AdminCropsPage() {
  const { toast } = useToast();
  const [crops, setCrops] = useState<any[]>([]);
  const [rules, setRules] = useState<any[]>([]);
  const [tab, setTab] = useState<'crops' | 'rules'>('crops');
  const [cropModal, setCropModal] = useState(false);
  const [ruleModal, setRuleModal] = useState(false);

  const [cropForm, setCropForm] = useState<any>({
    name: '', telugu_name: '', category: 'Cereal', season: 'Kharif',
    duration_days: 120, water_requirement: 'Medium', ideal_soil_types: 'Loamy',
    expected_yield_per_acre: 20, growing_guide: '',
  });
  const [ruleForm, setRuleForm] = useState<any>(null);

  const load = async () => {
    const [cRes, rRes] = await Promise.all([apiRequest('/crops/master'), apiRequest('/recommendations/rules')]);
    setCrops(cRes.items || []);
    setRules(rRes.items || []);
  };

  useEffect(() => {
    load();
  }, []);

  const saveCrop = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/admin/crops', { method: 'POST', body: JSON.stringify(cropForm) });
    toast('Crop saved', 'success');
    setCropModal(false);
    load();
  };

  const saveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest(`/admin/recommendations/rules/${ruleForm.id}`, { method: 'PUT', body: JSON.stringify(ruleForm) });
    toast('Recommendation rule updated', 'success');
    setRuleModal(false);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Crop Catalog & Recommendation Rules</h1>
          <p className="text-sm text-stone-500">Manage supported crops and tune rule-based suitability thresholds.</p>
        </div>
        {tab === 'crops' && (
          <button
            onClick={() => {
              setCropForm({ name: '', telugu_name: '', category: 'Cereal', season: 'Kharif', duration_days: 120, water_requirement: 'Medium', ideal_soil_types: 'Loamy', expected_yield_per_acre: 20, growing_guide: '' });
              setCropModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white"
          >
            <Plus className="h-4 w-4" /> Add Crop
          </button>
        )}
      </div>

      <div className="flex gap-2 border-b border-stone-200 dark:border-stone-800">
        <button onClick={() => setTab('crops')} className={`px-4 py-2 text-sm font-bold border-b-2 ${tab === 'crops' ? 'border-emerald-700 text-emerald-700' : 'border-transparent text-stone-500'}`}>Crop Master ({crops.length})</button>
        <button onClick={() => setTab('rules')} className={`px-4 py-2 text-sm font-bold border-b-2 ${tab === 'rules' ? 'border-emerald-700 text-emerald-700' : 'border-transparent text-stone-500'}`}>Recommendation Rules ({rules.length})</button>
      </div>

      {tab === 'crops' ? (
        <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500 dark:border-stone-800 dark:bg-stone-800/60">
              <tr>
                <th className="px-4 py-3">Crop</th>
                <th className="px-4 py-3">Season</th>
                <th className="px-4 py-3">Duration</th>
                <th className="px-4 py-3">Water</th>
                <th className="px-4 py-3">Ideal Soils</th>
                <th className="px-4 py-3 text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {crops.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-bold">{c.name} <span className="text-xs font-normal text-stone-500">{c.telugu_name}</span></td>
                  <td className="px-4 py-3"><Badge variant="green">{c.season}</Badge></td>
                  <td className="px-4 py-3">{c.duration_days} days</td>
                  <td className="px-4 py-3">{c.water_requirement}</td>
                  <td className="px-4 py-3 text-xs">{c.ideal_soil_types}</td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => { setCropForm(c); setCropModal(true); }} className="rounded-lg p-1.5 hover:bg-stone-100 dark:hover:bg-stone-800"><Pencil className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rules.map((r) => (
            <div key={r.id} className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between">
                <h3 className="font-bold">{r.crop_name}</h3>
                <button onClick={() => { setRuleForm(r); setRuleModal(true); }} className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1 text-xs font-semibold dark:border-stone-700">
                  <Pencil className="h-3.5 w-3.5" /> Tune Rule
                </button>
              </div>
              <p className="mt-2 text-xs text-stone-600 dark:text-stone-400">
                Soils: <strong>{r.soil_types}</strong> • pH: {r.ph_min}–{r.ph_max} • Temp: {r.temp_min}–{r.temp_max}°C • Rain: {r.rainfall_min}–{r.rainfall_max}mm
              </p>
              <p className="mt-1 text-xs text-stone-500">Seasons: {r.seasons} • Water: {r.water_availability_levels}</p>
            </div>
          ))}
        </div>
      )}

      <Modal open={cropModal} title="Save Crop Information" onClose={() => setCropModal(false)}>
        <form onSubmit={saveCrop} className="grid grid-cols-2 gap-3">
          <div><label className="text-xs font-semibold">Crop Name</label><input required value={cropForm.name} onChange={(e) => setCropForm({ ...cropForm, name: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" /></div>
          <div><label className="text-xs font-semibold">Telugu Name</label><input value={cropForm.telugu_name} onChange={(e) => setCropForm({ ...cropForm, telugu_name: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" /></div>
          <div><label className="text-xs font-semibold">Category</label><input required value={cropForm.category} onChange={(e) => setCropForm({ ...cropForm, category: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" /></div>
          <div><label className="text-xs font-semibold">Season</label><input required value={cropForm.season} onChange={(e) => setCropForm({ ...cropForm, season: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" /></div>
          <div><label className="text-xs font-semibold">Duration (Days)</label><input required type="number" value={cropForm.duration_days} onChange={(e) => setCropForm({ ...cropForm, duration_days: parseInt(e.target.value, 10) })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" /></div>
          <div><label className="text-xs font-semibold">Water Req.</label><select value={cropForm.water_requirement} onChange={(e) => setCropForm({ ...cropForm, water_requirement: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"><option>Low</option><option>Medium</option><option>High</option></select></div>
          <div className="col-span-2"><label className="text-xs font-semibold">Growing Guide</label><textarea rows={2} value={cropForm.growing_guide} onChange={(e) => setCropForm({ ...cropForm, growing_guide: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" /></div>
          <div className="col-span-2 flex justify-end gap-2"><button type="submit" className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white">Save Crop</button></div>
        </form>
      </Modal>

      {ruleForm && (
        <Modal open={ruleModal} title={`Edit Rule: ${ruleForm.crop_name}`} onClose={() => setRuleModal(false)}>
          <form onSubmit={saveRule} className="grid grid-cols-2 gap-3">
            <div className="col-span-2"><label className="text-xs font-semibold">Soil Types (CSV)</label><input value={ruleForm.soil_types} onChange={(e) => setRuleForm({ ...ruleForm, soil_types: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" /></div>
            <div><label className="text-xs font-semibold">pH Min</label><input type="number" step="0.1" value={ruleForm.ph_min} onChange={(e) => setRuleForm({ ...ruleForm, ph_min: parseFloat(e.target.value) })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" /></div>
            <div><label className="text-xs font-semibold">pH Max</label><input type="number" step="0.1" value={ruleForm.ph_max} onChange={(e) => setRuleForm({ ...ruleForm, ph_max: parseFloat(e.target.value) })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" /></div>
            <div><label className="text-xs font-semibold">Temp Min (°C)</label><input type="number" value={ruleForm.temp_min} onChange={(e) => setRuleForm({ ...ruleForm, temp_min: parseFloat(e.target.value) })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" /></div>
            <div><label className="text-xs font-semibold">Temp Max (°C)</label><input type="number" value={ruleForm.temp_max} onChange={(e) => setRuleForm({ ...ruleForm, temp_max: parseFloat(e.target.value) })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" /></div>
            <div className="col-span-2"><label className="text-xs font-semibold">Seasons (CSV)</label><input value={ruleForm.seasons} onChange={(e) => setRuleForm({ ...ruleForm, seasons: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" /></div>
            <div className="col-span-2 flex justify-end"><button type="submit" className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white">Update Rule</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
