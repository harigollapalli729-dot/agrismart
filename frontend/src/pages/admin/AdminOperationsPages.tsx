import React, { useEffect, useState } from 'react';
import { Megaphone, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { Badge } from '../../components/ui/Primitives';

export function AdminAnnouncementsPage() {
  const { toast } = useToast();
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [form, setForm] = useState({ title: '', content: '', category: 'Advisory', priority: 'High', target_role: 'farmer' });

  const load = () => apiRequest('/notifications').then((r) => setAnnouncements(r.announcements || []));
  useEffect(() => { load(); }, []);

  const publish = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/admin/announcements', { method: 'POST', body: JSON.stringify(form) });
    toast('Announcement published and notified to farmers', 'success');
    setForm({ title: '', content: '', category: 'Advisory', priority: 'High', target_role: 'farmer' });
    load();
  };

  const remove = async (id: number) => {
    await apiRequest(`/admin/announcements/${id}`, { method: 'DELETE' });
    toast('Announcement deleted', 'success');
    load();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">Publish Announcements & Advisories</h1>
      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={publish} className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
          <h2 className="font-bold flex items-center gap-2"><Megaphone className="h-4 w-4 text-emerald-700" /> New Broadcast</h2>
          <input required placeholder="Announcement Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          <textarea required rows={3} placeholder="Advisory details..." value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          <div className="grid grid-cols-3 gap-2">
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-xl border border-stone-300 px-2 py-2 text-xs dark:border-stone-700 dark:bg-stone-800">
              <option>Advisory</option><option>Weather Alert</option><option>Market Update</option><option>Scheme Notice</option><option>General</option>
            </select>
            <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="rounded-xl border border-stone-300 px-2 py-2 text-xs dark:border-stone-700 dark:bg-stone-800">
              <option>Normal</option><option>High</option><option>Urgent</option>
            </select>
            <select value={form.target_role} onChange={(e) => setForm({ ...form, target_role: e.target.value })} className="rounded-xl border border-stone-300 px-2 py-2 text-xs dark:border-stone-700 dark:bg-stone-800">
              <option value="farmer">Farmers</option><option value="all">All Users</option>
            </select>
          </div>
          <button type="submit" className="rounded-xl bg-emerald-700 px-5 py-2 text-sm font-bold text-white">Publish & Notify</button>
        </form>

        <div className="space-y-3">
          {announcements.map((a) => (
            <div key={a.id} className="flex items-start justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
              <div>
                <div className="flex items-center gap-2"><span className="font-bold text-sm">{a.title}</span><Badge variant="amber">{a.category}</Badge></div>
                <p className="mt-1 text-xs text-stone-500">{a.content}</p>
              </div>
              <button onClick={() => remove(a.id)} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<any[]>([]);
  useEffect(() => {
    apiRequest('/admin/audit-logs').then((r) => setLogs(r.items || []));
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">System Activity & Audit Logs</h1>
      <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-stone-200 bg-stone-50 uppercase text-stone-500 dark:border-stone-800 dark:bg-stone-800/60">
            <tr>
              <th className="px-4 py-3">Timestamp</th><th className="px-4 py-3">Actor</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Entity</th><th className="px-4 py-3">Details</th><th className="px-4 py-3">IP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-2.5">{new Date(l.created_at).toLocaleString()}</td>
                <td className="px-4 py-2.5 font-semibold">{l.user_email} ({l.user_role})</td>
                <td className="px-4 py-2.5"><Badge variant="blue">{l.action}</Badge></td>
                <td className="px-4 py-2.5">{l.entity_type} #{l.entity_id}</td>
                <td className="px-4 py-2.5">{l.details}</td>
                <td className="px-4 py-2.5">{l.ip_address}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminSettingsPage() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<any[]>([]);

  const load = () => apiRequest('/admin/settings').then((r) => setSettings(r.items || []));
  useEffect(() => { load(); }, []);

  const updateSetting = async (item: any) => {
    await apiRequest('/admin/settings', { method: 'PUT', body: JSON.stringify(item) });
    toast(`Updated ${item.setting_key}`, 'success');
    load();
  };

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-extrabold">Application Settings</h1>
      <div className="space-y-3">
        {settings.map((s, idx) => (
          <div key={s.setting_key} className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
            <p className="text-xs font-bold uppercase text-emerald-700 dark:text-emerald-400">{s.setting_key}</p>
            <p className="text-xs text-stone-500">{s.description}</p>
            <div className="mt-2 flex gap-2">
              <input
                value={s.setting_value}
                onChange={(e) => {
                  const next = [...settings];
                  next[idx] = { ...s, setting_value: e.target.value };
                  setSettings(next);
                }}
                className="flex-1 rounded-xl border border-stone-300 px-3 py-1.5 text-sm dark:border-stone-700 dark:bg-stone-800"
              />
              <button onClick={() => updateSetting(s)} className="rounded-xl bg-emerald-700 px-4 py-1.5 text-xs font-bold text-white">Save</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
