import React, { useEffect, useState } from 'react';
import { Plus, Archive, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { Badge, Modal } from '../../components/ui/Primitives';

export function AdminSchemesPage() {
  const { toast } = useToast();
  const [schemes, setSchemes] = useState<any[]>([]);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({
    scheme_name: '', category: 'Subsidy & Support', description: '',
    eligibility_criteria: '', required_documents: '', application_process: '', official_website: 'https://agricoop.gov.in',
  });

  const load = () => apiRequest('/schemes?status=all').then((r) => setSchemes(r.items || []));
  useEffect(() => { load(); }, []);

  const createScheme = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/admin/schemes', { method: 'POST', body: JSON.stringify(form) });
    toast('Government scheme published', 'success');
    setModal(false);
    load();
  };

  const archiveScheme = async (id: number) => {
    await apiRequest(`/admin/schemes/${id}/archive`, { method: 'POST' });
    toast('Scheme archived', 'info');
    load();
  };

  const deleteScheme = async (id: number) => {
    await apiRequest(`/admin/schemes/${id}`, { method: 'DELETE' });
    toast('Scheme deleted', 'success');
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold">Manage Government Schemes</h1>
          <p className="text-sm text-stone-500">Publish, archive, or remove verified agricultural welfare schemes.</p>
        </div>
        <button onClick={() => setModal(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white">
          <Plus className="h-4 w-4" /> Publish Scheme
        </button>
      </div>

      <div className="space-y-3">
        {schemes.map((s) => (
          <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold">{s.scheme_name}</h3>
                <Badge variant={s.status === 'Active' ? 'green' : 'gray'}>{s.status}</Badge>
              </div>
              <p className="mt-1 text-xs text-stone-500">{s.description}</p>
            </div>
            <div className="flex gap-2">
              {s.status === 'Active' && (
                <button onClick={() => archiveScheme(s.id)} className="inline-flex items-center gap-1 rounded-xl border border-stone-300 px-3 py-1.5 text-xs font-semibold dark:border-stone-700">
                  <Archive className="h-3.5 w-3.5" /> Archive
                </button>
              )}
              <button onClick={() => deleteScheme(s.id)} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
            </div>
          </div>
        ))}
      </div>

      <Modal open={modal} title="Publish Government Scheme" onClose={() => setModal(false)}>
        <form onSubmit={createScheme} className="space-y-3">
          <input required placeholder="Scheme Name" value={form.scheme_name} onChange={(e) => setForm({ ...form, scheme_name: e.target.value })} className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          <input required placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          <textarea required placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          <input required placeholder="Eligibility Criteria" value={form.eligibility_criteria} onChange={(e) => setForm({ ...form, eligibility_criteria: e.target.value })} className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          <input required placeholder="Required Documents" value={form.required_documents} onChange={(e) => setForm({ ...form, required_documents: e.target.value })} className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          <input required placeholder="Application Process" value={form.application_process} onChange={(e) => setForm({ ...form, application_process: e.target.value })} className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          <input required placeholder="Official Website URL" value={form.official_website} onChange={(e) => setForm({ ...form, official_website: e.target.value })} className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          <div className="flex justify-end"><button type="submit" className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white">Publish</button></div>
        </form>
      </Modal>
    </div>
  );
}
