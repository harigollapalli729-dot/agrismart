import React, { useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, FlaskConical } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { Badge, ConfirmDialog, EmptyState, Modal, Pagination } from '../../components/ui/Primitives';

const emptyForm = {
  field_name: '',
  location: '',
  land_area_acres: '2.5',
  soil_type: 'Alluvial',
  irrigation_source: 'Borewell',
  cultivation_status: 'Active',
  previous_crop_history: '',
  ownership_type: 'Owned',
};

export function LandsPage() {
  const { toast } = useToast();
  const [fields, setFields] = useState<any[]>([]);
  const [soilRecords, setSoilRecords] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const [soilModalOpen, setSoilModalOpen] = useState(false);
  const [soilForm, setSoilForm] = useState({
    field_id: '',
    soil_type: 'Alluvial',
    ph_level: '6.8',
    nitrogen_kg_ha: '240',
    phosphorus_kg_ha: '40',
    potassium_kg_ha: '280',
    organic_carbon_pct: '0.7',
    moisture_pct: '30',
    lab_notes: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [fRes, sRes] = await Promise.all([
        apiRequest(`/fields?page=${page}&limit=10&search=${encodeURIComponent(search)}&status=${encodeURIComponent(statusFilter)}`),
        apiRequest('/soil-records'),
      ]);
      setFields(fRes.items || []);
      setTotal(fRes.pagination?.total || 0);
      setSoilRecords(sRes.items || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [page, search, statusFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (item: any) => {
    setEditingId(item.id);
    setForm({
      field_name: item.field_name,
      location: item.location,
      land_area_acres: String(item.land_area_acres),
      soil_type: item.soil_type,
      irrigation_source: item.irrigation_source,
      cultivation_status: item.cultivation_status,
      previous_crop_history: item.previous_crop_history || '',
      ownership_type: item.ownership_type,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { ...form, land_area_acres: parseFloat(form.land_area_acres) };
    try {
      if (editingId) {
        await apiRequest(`/fields/${editingId}`, { method: 'PUT', body: JSON.stringify(payload) });
        toast('Field updated successfully', 'success');
      } else {
        await apiRequest('/fields', { method: 'POST', body: JSON.stringify(payload) });
        toast('Field added successfully', 'success');
      }
      setModalOpen(false);
      loadData();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await apiRequest(`/fields/${deleteId}`, { method: 'DELETE' });
      toast('Field deleted', 'success');
      setDeleteId(null);
      loadData();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleSaveSoil = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/soil-records', {
        method: 'POST',
        body: JSON.stringify({
          field_id: Number(soilForm.field_id),
          soil_type: soilForm.soil_type,
          ph_level: parseFloat(soilForm.ph_level),
          nitrogen_kg_ha: parseFloat(soilForm.nitrogen_kg_ha),
          phosphorus_kg_ha: parseFloat(soilForm.phosphorus_kg_ha),
          potassium_kg_ha: parseFloat(soilForm.potassium_kg_ha),
          organic_carbon_pct: parseFloat(soilForm.organic_carbon_pct),
          moisture_pct: parseFloat(soilForm.moisture_pct),
          lab_notes: soilForm.lab_notes,
        }),
      });
      toast('Soil test record saved', 'success');
      setSoilModalOpen(false);
      loadData();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Land & Soil Management</h1>
          <p className="text-sm text-stone-500">Manage agricultural fields, ownership, irrigation sources, and soil test results.</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => {
              setSoilForm({ ...soilForm, field_id: fields[0]?.id ? String(fields[0].id) : '' });
              setSoilModalOpen(true);
            }}
            disabled={fields.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-700 px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50 disabled:opacity-40 dark:border-emerald-500 dark:text-emerald-400"
          >
            <FlaskConical className="h-4 w-4" /> Log Soil Test
          </button>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
          >
            <Plus className="h-4 w-4" /> Add Field
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search field name, location, or soil..."
            className="w-full rounded-xl border border-stone-300 bg-white pl-9 pr-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
        >
          <option value="">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Preparation">Preparation</option>
          <option value="Fallow">Fallow</option>
          <option value="Harvested">Harvested</option>
        </select>
      </div>

      {/* Fields Table */}
      {!loading && fields.length === 0 ? (
        <EmptyState
          title="No agricultural fields found"
          description="Add your first agricultural plot with area, soil type, and irrigation source."
          action={<button onClick={openCreate} className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white">Add First Field</button>}
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-xs dark:border-stone-800 dark:bg-stone-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500 dark:border-stone-800 dark:bg-stone-800/60">
              <tr>
                <th className="px-4 py-3">Field Name</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Area (Acres)</th>
                <th className="px-4 py-3">Soil Type</th>
                <th className="px-4 py-3">Irrigation</th>
                <th className="px-4 py-3">Ownership</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {fields.map((f) => (
                <tr key={f.id} className="hover:bg-stone-50/70 dark:hover:bg-stone-800/40">
                  <td className="px-4 py-3 font-semibold">
                    {f.field_name}
                    {f.previous_crop_history && (
                      <p className="text-xs font-normal text-stone-500">Prev: {f.previous_crop_history}</p>
                    )}
                  </td>
                  <td className="px-4 py-3">{f.location}</td>
                  <td className="px-4 py-3 font-medium">{f.land_area_acres}</td>
                  <td className="px-4 py-3">{f.soil_type}</td>
                  <td className="px-4 py-3">{f.irrigation_source}</td>
                  <td className="px-4 py-3">{f.ownership_type}</td>
                  <td className="px-4 py-3">
                    <Badge variant={f.cultivation_status === 'Active' ? 'green' : 'amber'}>
                      {f.cultivation_status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1">
                      <button onClick={() => openEdit(f)} className="rounded-lg p-1.5 text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800" title="Edit">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => setDeleteId(f.id)} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40" title="Delete">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination page={page} limit={10} total={total} onChange={setPage} />

      {/* Soil Records */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
        <h2 className="text-lg font-bold">Soil Lab Test Records</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 text-xs uppercase text-stone-500 dark:border-stone-800">
              <tr>
                <th className="py-2 pr-4">Field</th>
                <th className="py-2 pr-4">Soil</th>
                <th className="py-2 pr-4">pH</th>
                <th className="py-2 pr-4">N-P-K (kg/ha)</th>
                <th className="py-2 pr-4">Moisture</th>
                <th className="py-2 pr-4">Tested Date</th>
                <th className="py-2">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {soilRecords.map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 pr-4 font-semibold">{s.field_name}</td>
                  <td className="py-2.5 pr-4">{s.soil_type}</td>
                  <td className="py-2.5 pr-4 font-bold text-emerald-700 dark:text-emerald-400">{s.ph_level}</td>
                  <td className="py-2.5 pr-4">{s.nitrogen_kg_ha} / {s.phosphorus_kg_ha} / {s.potassium_kg_ha}</td>
                  <td className="py-2.5 pr-4">{s.moisture_pct}%</td>
                  <td className="py-2.5 pr-4">{s.tested_at}</td>
                  <td className="py-2.5 text-xs text-stone-500">{s.lab_notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Field Modal */}
      <Modal open={modalOpen} title={editingId ? 'Edit Agricultural Field' : 'Add Agricultural Field'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Field Name</label>
            <input required value={form.field_name} onChange={(e) => setForm({ ...form, field_name: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Location</label>
            <input required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Area (Acres)</label>
            <input required type="number" step="0.01" min="0.1" value={form.land_area_acres} onChange={(e) => setForm({ ...form, land_area_acres: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Soil Type</label>
            <select value={form.soil_type} onChange={(e) => setForm({ ...form, soil_type: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800">
              {['Alluvial', 'Black', 'Red', 'Loamy', 'Sandy Loam', 'Clay', 'Clay Loam'].map((st) => <option key={st}>{st}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Irrigation Source</label>
            <select value={form.irrigation_source} onChange={(e) => setForm({ ...form, irrigation_source: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800">
              {['Canal & Borewell', 'Drip Borewell', 'Drip Irrigation', 'Borewell', 'Sprinkler', 'Rainfed'].map((src) => <option key={src}>{src}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Ownership Type</label>
            <select value={form.ownership_type} onChange={(e) => setForm({ ...form, ownership_type: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800">
              {['Owned', 'Leased', 'Shared', 'Family'].map((o) => <option key={o}>{o}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Cultivation Status</label>
            <select value={form.cultivation_status} onChange={(e) => setForm({ ...form, cultivation_status: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800">
              {['Active', 'Preparation', 'Fallow', 'Harvested'].map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Previous Crop History</label>
            <input value={form.previous_crop_history} onChange={(e) => setForm({ ...form, previous_crop_history: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium dark:border-stone-700">Cancel</button>
            <button type="submit" className="rounded-xl bg-emerald-700 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-800">Save Field</button>
          </div>
        </form>
      </Modal>

      {/* Soil Modal */}
      <Modal open={soilModalOpen} title="Log Soil Lab Record" onClose={() => setSoilModalOpen(false)}>
        <form onSubmit={handleSaveSoil} className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label className="text-xs font-semibold uppercase text-stone-500">Field</label>
            <select required value={soilForm.field_id} onChange={(e) => setSoilForm({ ...soilForm, field_id: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800">
              {fields.map((f) => <option key={f.id} value={f.id}>{f.field_name}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Soil Type</label>
            <input required value={soilForm.soil_type} onChange={(e) => setSoilForm({ ...soilForm, soil_type: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Soil pH</label>
            <input required type="number" step="0.1" value={soilForm.ph_level} onChange={(e) => setSoilForm({ ...soilForm, ph_level: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Nitrogen (kg/ha)</label>
            <input type="number" value={soilForm.nitrogen_kg_ha} onChange={(e) => setSoilForm({ ...soilForm, nitrogen_kg_ha: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Phosphorus (kg/ha)</label>
            <input type="number" value={soilForm.phosphorus_kg_ha} onChange={(e) => setSoilForm({ ...soilForm, phosphorus_kg_ha: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Potassium (kg/ha)</label>
            <input type="number" value={soilForm.potassium_kg_ha} onChange={(e) => setSoilForm({ ...soilForm, potassium_kg_ha: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Moisture (%)</label>
            <input type="number" step="0.1" value={soilForm.moisture_pct} onChange={(e) => setSoilForm({ ...soilForm, moisture_pct: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div className="col-span-2">
            <label className="text-xs font-semibold uppercase text-stone-500">Lab Notes</label>
            <textarea rows={2} value={soilForm.lab_notes} onChange={(e) => setSoilForm({ ...soilForm, lab_notes: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div className="col-span-2 flex justify-end gap-2">
            <button type="button" onClick={() => setSoilModalOpen(false)} className="rounded-xl border border-stone-300 px-4 py-2 text-sm dark:border-stone-700">Cancel</button>
            <button type="submit" className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white">Save Soil Record</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteId !== null}
        title="Delete Field"
        message="Are you sure you want to delete this field? Linked crop cycles and schedules may also be removed."
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
