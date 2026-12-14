import React, { useEffect, useState } from 'react';
import { Plus, Upload, Trash2, ShieldAlert, BookOpen } from 'lucide-react';
import { apiRequest, uploadImage } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { Badge, Modal } from '../../components/ui/Primitives';

export function CropHealthPage() {
  const { toast } = useToast();
  const [data, setData] = useState<any>({ records: [], disease_library: [], disclaimer: '' });
  const [modalOpen, setModalOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState({
    crop_name: 'Paddy',
    health_status: 'Monitoring',
    observed_symptoms: '',
    affected_part: 'Leaves',
    severity: 'Medium',
    image_url: '',
    notes: '',
  });

  const load = () => apiRequest('/crop-health').then(setData);

  useEffect(() => {
    load();
  }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadImage(file, 'crop_health');
      setForm((p) => ({ ...p, image_url: res.url }));
      toast('Symptom photo uploaded', 'success');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/crop-health', { method: 'POST', body: JSON.stringify(form) });
      toast('Crop health observation recorded', 'success');
      setModalOpen(false);
      setForm({ crop_name: 'Paddy', health_status: 'Monitoring', observed_symptoms: '', affected_part: 'Leaves', severity: 'Medium', image_url: '', notes: '' });
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleDelete = async (id: number) => {
    await apiRequest(`/crop-health/${id}`, { method: 'DELETE' });
    toast('Observation deleted', 'success');
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Crop Health & Disease Reference</h1>
          <p className="text-sm text-stone-500">Log visible crop symptoms, attach field photos, and review preventive agronomic guidance.</p>
        </div>
        <button onClick={() => setModalOpen(true)} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800">
          <Plus className="h-4 w-4" /> Log Health Observation
        </button>
      </div>

      {data.disclaimer && (
        <div className="flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-xs text-sky-900 dark:border-sky-900 dark:bg-sky-950/50 dark:text-sky-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
          <span>{data.disclaimer}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <h2 className="text-base font-bold">Your Symptom & Health Records</h2>
          {(data.records || []).map((r: any) => (
            <div key={r.id} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-start justify-between gap-3">
                <div className="flex gap-3">
                  {r.image_url && <img src={r.image_url} alt={r.crop_name} className="h-16 w-16 rounded-xl object-cover" />}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold">{r.crop_name}</span>
                      <Badge variant={r.severity === 'High' || r.severity === 'Critical' ? 'red' : 'amber'}>{r.severity}</Badge>
                      <Badge variant="blue">{r.health_status}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-stone-600 dark:text-stone-300"><strong>Symptoms:</strong> {r.observed_symptoms}</p>
                    <p className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">Reference Match: {r.matched_condition}</p>
                    <p className="mt-1 text-xs text-stone-500"><strong>Guidance:</strong> {r.preventive_guidance}</p>
                    {r.expert_consultation_recommended && (
                      <p className="mt-1 text-xs font-bold text-red-600 dark:text-red-400">Expert agronomist consultation recommended</p>
                    )}
                  </div>
                </div>
                <button onClick={() => handleDelete(r.id)} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-3">
          <h2 className="text-base font-bold flex items-center gap-2"><BookOpen className="h-4 w-4 text-emerald-700" /> Disease Information Library</h2>
          {(data.disease_library || []).map((d: any) => (
            <div key={d.id} className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm">{d.crop} — {d.condition_name}</h3>
                <Badge variant="gray">{d.category}</Badge>
              </div>
              <p className="mt-1.5 text-xs text-stone-600 dark:text-stone-400"><strong>Typical Symptoms:</strong> {d.typical_symptoms}</p>
              <p className="mt-1 text-xs text-emerald-800 dark:text-emerald-300"><strong>Preventive Guide:</strong> {d.preventive_guidance}</p>
            </div>
          ))}
        </div>
      </div>

      <Modal open={modalOpen} title="Record Crop Health Observation" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold uppercase text-stone-500">Crop Name</label>
              <select value={form.crop_name} onChange={(e) => setForm({ ...form, crop_name: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800">
                {['Paddy', 'Wheat', 'Maize', 'Cotton', 'Sugarcane', 'Groundnut', 'Chilli', 'Tomato', 'Banana', 'Pulses'].map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold uppercase text-stone-500">Severity</label>
              <select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800">
                {['Low', 'Medium', 'High', 'Critical'].map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Observed Symptoms</label>
            <textarea required rows={3} value={form.observed_symptoms} onChange={(e) => setForm({ ...form, observed_symptoms: e.target.value })} placeholder="Describe spots, yellowing, curling, pests..." className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Upload Photo</label>
            <label className="mt-1 flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-stone-300 px-3 py-2 text-xs dark:border-stone-700">
              <Upload className="h-4 w-4 text-emerald-700" />
              <span>{uploading ? 'Uploading...' : form.image_url ? 'Photo attached' : 'Select crop photo'}</span>
              <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-stone-300 px-4 py-2 text-sm dark:border-stone-700">Cancel</button>
            <button type="submit" className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white">Save Observation</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
