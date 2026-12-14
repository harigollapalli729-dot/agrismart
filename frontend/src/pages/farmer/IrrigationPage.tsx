import React, { useEffect, useState } from 'react';
import { Plus, CheckCircle2, Trash2, Droplets } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { Badge, Modal } from '../../components/ui/Primitives';

export function IrrigationPage() {
  const { toast } = useToast();
  const [data, setData] = useState<any>({ schedules: [], logs: [], water_by_field: [] });
  const [fields, setFields] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    field_id: '',
    title: '',
    irrigation_method: 'Drip',
    scheduled_date: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    scheduled_time: '06:00',
    duration_minutes: '60',
    planned_water_liters: '15000',
    reminder_enabled: true,
    recurrence: 'Once',
    notes: '',
  });

  const load = async () => {
    const [irr, fRes] = await Promise.all([apiRequest('/irrigation'), apiRequest('/fields?limit=100')]);
    setData(irr);
    setFields(fRes.items || []);
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/irrigation/schedules', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          field_id: Number(form.field_id),
          duration_minutes: parseInt(form.duration_minutes, 10),
          planned_water_liters: parseFloat(form.planned_water_liters),
        }),
      });
      toast('Irrigation schedule created', 'success');
      setModalOpen(false);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleComplete = async (id: number, plannedLiters: number) => {
    try {
      await apiRequest(`/irrigation/schedules/${id}/complete`, {
        method: 'POST',
        body: JSON.stringify({ actual_water_liters: plannedLiters, notes: 'Completed from web portal' }),
      });
      toast('Marked completed and logged water usage!', 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleDelete = async (id: number) => {
    await apiRequest(`/irrigation/schedules/${id}`, { method: 'DELETE' });
    toast('Schedule deleted', 'success');
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Irrigation Management & Water Analytics</h1>
          <p className="text-sm text-stone-500">Schedule irrigation, configure reminders, complete sessions, and monitor water usage.</p>
        </div>
        <button
          onClick={() => {
            setForm((p) => ({ ...p, field_id: fields[0]?.id ? String(fields[0].id) : '' }));
            setModalOpen(true);
          }}
          disabled={fields.length === 0}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-40"
        >
          <Plus className="h-4 w-4" /> New Schedule
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
          <h2 className="text-base font-bold">Irrigation Schedules</h2>
          <div className="mt-4 space-y-3">
            {(data.schedules || []).map((s: any) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 p-4 dark:border-stone-800">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold">{s.title}</h3>
                    <Badge variant={s.status === 'Completed' ? 'green' : 'blue'}>{s.status}</Badge>
                    {s.reminder_enabled && <Badge variant="amber">Reminder On</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-stone-500">
                    {s.field_name} • {s.irrigation_method} • {s.scheduled_date} at {s.scheduled_time} • {s.duration_minutes} mins • {Number(s.planned_water_liters).toLocaleString()} L
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {s.status === 'Scheduled' && (
                    <button
                      onClick={() => handleComplete(s.id, s.planned_water_liters)}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Mark Complete
                    </button>
                  )}
                  <button onClick={() => handleDelete(s.id)} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
          <h2 className="text-base font-bold flex items-center gap-2"><Droplets className="h-4 w-4 text-sky-600" /> Water Consumption by Field (Liters)</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.water_by_field || []}>
                <XAxis dataKey="field_name" fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip />
                <Bar dataKey="total_liters" fill="#0284c7" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Logs table */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
        <h2 className="text-base font-bold">Irrigation History Logs</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 text-xs uppercase text-stone-500 dark:border-stone-800">
              <tr>
                <th className="py-2 pr-4">Date</th>
                <th className="py-2 pr-4">Field</th>
                <th className="py-2 pr-4">Method</th>
                <th className="py-2 pr-4">Duration</th>
                <th className="py-2 pr-4">Water Used</th>
                <th className="py-2">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {(data.logs || []).map((l: any) => (
                <tr key={l.id}>
                  <td className="py-2.5 pr-4">{new Date(l.irrigated_at).toLocaleDateString()}</td>
                  <td className="py-2.5 pr-4 font-semibold">{l.field_name}</td>
                  <td className="py-2.5 pr-4">{l.irrigation_method}</td>
                  <td className="py-2.5 pr-4">{l.duration_minutes} min</td>
                  <td className="py-2.5 pr-4 font-bold text-sky-700 dark:text-sky-400">{Number(l.water_used_liters).toLocaleString()} L</td>
                  <td className="py-2.5 text-xs text-stone-500">{l.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} title="Create Irrigation Schedule" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label className="text-xs font-semibold uppercase text-stone-500">Schedule Title</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g., Morning Drip Cycle" className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Field</label>
            <select required value={form.field_id} onChange={(e) => setForm({ ...form, field_id: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800">
              {fields.map((f) => <option key={f.id} value={f.id}>{f.field_name}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Method</label>
            <select value={form.irrigation_method} onChange={(e) => setForm({ ...form, irrigation_method: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800">
              {['Drip', 'Sprinkler', 'Canal Flood', 'Furrow'].map((m) => <option key={m}>{m}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Date</label>
            <input required type="date" value={form.scheduled_date} onChange={(e) => setForm({ ...form, scheduled_date: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Time</label>
            <input type="time" value={form.scheduled_time} onChange={(e) => setForm({ ...form, scheduled_time: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Duration (Min)</label>
            <input type="number" min="5" value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Water (Liters)</label>
            <input type="number" min="0" value={form.planned_water_liters} onChange={(e) => setForm({ ...form, planned_water_liters: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div className="col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-stone-300 px-4 py-2 text-sm dark:border-stone-700">Cancel</button>
            <button type="submit" className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-bold text-white">Save Schedule</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
