import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Upload } from 'lucide-react';
import { apiRequest, uploadImage } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { Badge, ConfirmDialog, EmptyState, Modal } from '../../components/ui/Primitives';

const STAGES = [
  'Land Preparation',
  'Sowing',
  'Seedling',
  'Vegetative',
  'Flowering',
  'Fruiting / Grain Filling',
  'Maturity',
  'Harvested',
];

export function CropsPage() {
  const { toast } = useToast();
  const [cycles, setCycles] = useState<any[]>([]);
  const [fields, setFields] = useState<any[]>([]);
  const [cropMaster, setCropMaster] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState({
    field_id: '',
    crop_name: 'Paddy',
    crop_category: 'Cereal',
    season: 'Kharif',
    sowing_date: new Date().toISOString().slice(0, 10),
    expected_harvest_date: new Date(Date.now() + 120 * 86400000).toISOString().slice(0, 10),
    growth_stage: 'Seedling',
    cultivated_area_acres: '2.0',
    expected_yield_quintals: '50',
    actual_yield_quintals: '0',
    cultivation_status: 'Growing',
    image_url: '',
    farmer_notes: '',
  });

  const load = async () => {
    const [cRes, fRes, mRes] = await Promise.all([
      apiRequest('/crop-cycles'),
      apiRequest('/fields?limit=100'),
      apiRequest('/crops/master'),
    ]);
    setCycles(cRes.items || []);
    setFields(fRes.items || []);
    setCropMaster(mRes.items || []);
  };

  useEffect(() => {
    load();
  }, []);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadImage(file, 'crop_cycles');
      setForm((prev) => ({ ...prev, image_url: res.url }));
      toast('Crop image uploaded', 'success');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setUploading(false);
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setForm((prev) => ({ ...prev, field_id: fields[0]?.id ? String(fields[0].id) : '' }));
    setModalOpen(true);
  };

  const openEdit = (item: any) => {
    setEditingId(item.id);
    setForm({
      field_id: String(item.field_id),
      crop_name: item.crop_name,
      crop_category: item.crop_category,
      season: item.season,
      sowing_date: item.sowing_date,
      expected_harvest_date: item.expected_harvest_date,
      growth_stage: item.growth_stage,
      cultivated_area_acres: String(item.cultivated_area_acres),
      expected_yield_quintals: String(item.expected_yield_quintals),
      actual_yield_quintals: String(item.actual_yield_quintals),
      cultivation_status: item.cultivation_status,
      image_url: item.image_url || '',
      farmer_notes: item.farmer_notes || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...form,
      field_id: Number(form.field_id),
      cultivated_area_acres: parseFloat(form.cultivated_area_acres),
      expected_yield_quintals: parseFloat(form.expected_yield_quintals || '0'),
      actual_yield_quintals: parseFloat(form.actual_yield_quintals || '0'),
    };
    try {
      if (editingId) {
        await apiRequest(`/crop-cycles/${editingId}`, { method: 'PUT', body: JSON.stringify(payload) });
        toast('Crop cultivation record updated', 'success');
      } else {
        await apiRequest('/crop-cycles', { method: 'POST', body: JSON.stringify(payload) });
        toast('Crop cycle created', 'success');
      }
      setModalOpen(false);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    await apiRequest(`/crop-cycles/${deleteId}`, { method: 'DELETE' });
    toast('Crop cycle removed', 'success');
    setDeleteId(null);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Crop Management & Growth Timeline</h1>
          <p className="text-sm text-stone-500">Track crop cycles, growth stages, yield expectations, and field photos.</p>
        </div>
        <button
          onClick={openCreate}
          disabled={fields.length === 0}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-40"
        >
          <Plus className="h-4 w-4" /> New Crop Cycle
        </button>
      </div>

      {cycles.length === 0 ? (
        <EmptyState
          title="No crop cycles recorded"
          description="Add a field first, then log your sowing date, growth stage, and expected harvest."
        />
      ) : (
        <div className="space-y-4">
          {cycles.map((c) => {
            const stageIdx = Math.max(0, STAGES.indexOf(c.growth_stage));
            const pct = Math.round(((stageIdx + 1) / STAGES.length) * 100);
            return (
              <div key={c.id} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    {c.image_url && (
                      <img src={c.image_url} alt={c.crop_name} className="h-16 w-16 rounded-xl object-cover border border-stone-200" />
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-bold">{c.crop_name}</h3>
                        <Badge variant={c.cultivation_status === 'Growing' ? 'green' : c.cultivation_status === 'Harvested' ? 'blue' : 'amber'}>
                          {c.cultivation_status}
                        </Badge>
                        <Badge variant="gray">{c.season}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-stone-500">
                        Field: <span className="font-semibold text-stone-700 dark:text-stone-300">{c.field_name}</span> • Area: {c.cultivated_area_acres} Acres • Sown: {c.sowing_date} • Expected Harvest: {c.expected_harvest_date}
                      </p>
                      <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
                        Expected Yield: <strong>{c.expected_yield_quintals} Q</strong> {c.actual_yield_quintals > 0 && `• Actual Yield: ${c.actual_yield_quintals} Q`}
                      </p>
                      {c.farmer_notes && <p className="mt-1.5 text-xs italic text-stone-500">"{c.farmer_notes}"</p>}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => openEdit(c)} className="rounded-lg p-2 text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800">
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button onClick={() => setDeleteId(c.id)} className="rounded-lg p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Visual Growth Timeline */}
                <div className="mt-5">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">Growth Stage: {c.growth_stage}</span>
                    <span className="text-stone-500">{pct}% progression</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800">
                    <div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-2 grid grid-cols-4 gap-1 sm:grid-cols-8">
                    {STAGES.map((st, idx) => (
                      <div key={st} className={`text-[10px] truncate ${idx <= stageIdx ? 'font-bold text-emerald-700 dark:text-emerald-400' : 'text-stone-400'}`}>
                        {idx <= stageIdx ? '● ' : '○ '}{st}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} title={editingId ? 'Update Crop Cycle' : 'Add Crop Cycle'} onClose={() => setModalOpen(false)} maxWidth="max-w-2xl">
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Field</label>
            <select required value={form.field_id} onChange={(e) => setForm({ ...form, field_id: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800">
              {fields.map((f) => <option key={f.id} value={f.id}>{f.field_name} ({f.land_area_acres} ac)</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Crop</label>
            <select
              value={form.crop_name}
              onChange={(e) => {
                const selected = cropMaster.find((m) => m.name === e.target.value);
                setForm({
                  ...form,
                  crop_name: e.target.value,
                  crop_category: selected?.category || form.crop_category,
                  season: selected?.season || form.season,
                });
              }}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800"
            >
              {cropMaster.map((m) => <option key={m.id} value={m.name}>{m.name}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Sowing Date</label>
            <input required type="date" value={form.sowing_date} onChange={(e) => setForm({ ...form, sowing_date: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Expected Harvest Date</label>
            <input required type="date" value={form.expected_harvest_date} onChange={(e) => setForm({ ...form, expected_harvest_date: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Growth Stage</label>
            <select value={form.growth_stage} onChange={(e) => setForm({ ...form, growth_stage: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800">
              {STAGES.map((st) => <option key={st}>{st}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Cultivation Status</label>
            <select value={form.cultivation_status} onChange={(e) => setForm({ ...form, cultivation_status: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800">
              {['Planned', 'Growing', 'Harvested', 'Failed'].map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Cultivated Area (Acres)</label>
            <input required type="number" step="0.1" min="0.1" value={form.cultivated_area_acres} onChange={(e) => setForm({ ...form, cultivated_area_acres: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Expected Yield (Quintals)</label>
            <input type="number" step="0.5" value={form.expected_yield_quintals} onChange={(e) => setForm({ ...form, expected_yield_quintals: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          {editingId && (
            <div>
              <label className="text-xs font-semibold uppercase text-stone-500">Actual Yield (Quintals)</label>
              <input type="number" step="0.5" value={form.actual_yield_quintals} onChange={(e) => setForm({ ...form, actual_yield_quintals: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
            </div>
          )}
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Crop Image</label>
            <label className="mt-1 flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-stone-300 px-3 py-2 text-xs font-medium hover:bg-stone-50 dark:border-stone-700">
              <Upload className="h-4 w-4 text-emerald-700" />
              <span>{uploading ? 'Uploading...' : form.image_url ? 'Image Attached (Replace)' : 'Upload Field Photo'}</span>
              <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
            </label>
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold uppercase text-stone-500">Farmer Notes</label>
            <textarea rows={2} value={form.farmer_notes} onChange={(e) => setForm({ ...form, farmer_notes: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-stone-300 px-4 py-2 text-sm dark:border-stone-700">Cancel</button>
            <button type="submit" className="rounded-xl bg-emerald-700 px-5 py-2 text-sm font-bold text-white">Save Crop Cycle</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteId !== null}
        title="Delete Crop Cycle"
        message="Are you sure you want to delete this crop cultivation record?"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
