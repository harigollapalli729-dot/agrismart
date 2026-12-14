import React, { useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useLang } from '../../context/LangContext';
import { useToast } from '../../context/ToastContext';

export function ProfilePage() {
  const { refreshUser } = useAuth();
  const { setLang } = useLang();
  const { toast } = useToast();

  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    preferred_language: 'en',
    village: '',
    mandal: '',
    district: '',
    state: 'Telangana',
    experience_years: 0,
    primary_crops: '',
    farming_type: '',
    latitude: 17.385,
    longitude: 78.4867,
  });

  useEffect(() => {
    apiRequest('/auth/me').then((me) => {
      setForm({
        full_name: me.full_name || '',
        phone: me.phone || '',
        preferred_language: me.preferred_language || 'en',
        village: me.profile?.village || '',
        mandal: me.profile?.mandal || '',
        district: me.profile?.district || '',
        state: me.profile?.state || 'Telangana',
        experience_years: me.profile?.experience_years || 0,
        primary_crops: me.profile?.primary_crops || '',
        farming_type: me.profile?.farming_type || '',
        latitude: me.profile?.latitude || 17.385,
        longitude: me.profile?.longitude || 78.4867,
      });
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      setLang(form.preferred_language === 'te' ? 'te' : 'en');
      await refreshUser();
      toast('Profile updated successfully', 'success');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Farmer Profile & Preferences</h1>
        <p className="text-sm text-stone-500">Update your farm coordinates (used for localized weather) and language settings.</p>
      </div>

      <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 rounded-2xl border border-stone-200 bg-white p-6 sm:grid-cols-2 dark:border-stone-800 dark:bg-stone-900">
        <div>
          <label className="text-xs font-semibold uppercase text-stone-500">Full Name</label>
          <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
        </div>
        <div>
          <label className="text-xs font-semibold uppercase text-stone-500">Phone</label>
          <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
        </div>
        <div>
          <label className="text-xs font-semibold uppercase text-stone-500">Language</label>
          <select value={form.preferred_language} onChange={(e) => setForm({ ...form, preferred_language: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800">
            <option value="en">English</option>
            <option value="te">తెలుగు (Telugu)</option>
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold uppercase text-stone-500">Village</label>
          <input value={form.village} onChange={(e) => setForm({ ...form, village: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
        </div>
        <div>
          <label className="text-xs font-semibold uppercase text-stone-500">District</label>
          <input value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
        </div>
        <div>
          <label className="text-xs font-semibold uppercase text-stone-500">State</label>
          <input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
        </div>
        <div className="sm:col-span-2">
          <label className="text-xs font-semibold uppercase text-stone-500">Primary Crops</label>
          <input value={form.primary_crops} onChange={(e) => setForm({ ...form, primary_crops: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
        </div>
        <div>
          <label className="text-xs font-semibold uppercase text-stone-500">Latitude</label>
          <input type="number" step="0.0001" value={form.latitude} onChange={(e) => setForm({ ...form, latitude: parseFloat(e.target.value) })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
        </div>
        <div>
          <label className="text-xs font-semibold uppercase text-stone-500">Longitude</label>
          <input type="number" step="0.0001" value={form.longitude} onChange={(e) => setForm({ ...form, longitude: parseFloat(e.target.value) })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
        </div>
        <div className="sm:col-span-2 flex justify-end">
          <button type="submit" className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">
            Save Profile
          </button>
        </div>
      </form>
    </div>
  );
}
