import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, Megaphone } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { Badge } from '../../components/ui/Primitives';

export function NotificationsPage() {
  const { toast } = useToast();
  const [data, setData] = useState<any>({ notifications: [], announcements: [], unread_count: 0 });

  const load = () => apiRequest('/notifications').then(setData);
  useEffect(() => {
    load();
  }, []);

  const markRead = async (id: number) => {
    await apiRequest(`/notifications/${id}/read`, { method: 'PUT' });
    load();
  };

  const markAllRead = async () => {
    await apiRequest('/notifications/read-all', { method: 'PUT' });
    toast('All notifications marked read', 'success');
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Notifications & Advisories</h1>
          <p className="text-sm text-stone-500">Irrigation reminders, harvest alerts, market digests, and admin announcements.</p>
        </div>
        <button onClick={markAllRead} className="inline-flex items-center gap-2 rounded-xl border border-emerald-700 px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500 dark:text-emerald-400">
          <CheckCheck className="h-4 w-4" /> Mark All Read ({data.unread_count})
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <h2 className="text-base font-bold flex items-center gap-2"><Bell className="h-4 w-4 text-emerald-700" /> Personal Alerts</h2>
          {(data.notifications || []).map((n: any) => (
            <div
              key={n.id}
              onClick={() => !n.is_read && markRead(n.id)}
              className={`cursor-pointer rounded-2xl border p-4 transition ${
                n.is_read
                  ? 'border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900'
                  : 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm">{n.title}</span>
                <Badge variant={n.is_read ? 'gray' : 'green'}>{n.type}</Badge>
              </div>
              <p className="mt-1 text-xs text-stone-600 dark:text-stone-300">{n.message}</p>
            </div>
          ))}
        </div>

        <div className="space-y-3">
          <h2 className="text-base font-bold flex items-center gap-2"><Megaphone className="h-4 w-4 text-amber-600" /> Published Announcements</h2>
          {(data.announcements || []).map((a: any) => (
            <div key={a.id} className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm">{a.title}</span>
                <Badge variant={a.priority === 'High' || a.priority === 'Urgent' ? 'red' : 'amber'}>{a.category}</Badge>
              </div>
              <p className="mt-1.5 text-xs text-stone-600 dark:text-stone-300">{a.content}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
