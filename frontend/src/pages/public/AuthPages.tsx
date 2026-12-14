import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sprout, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export function LoginPage() {
  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const user = await login(email, password);
      toast(`Welcome back, ${user.full_name}!`, 'success');
      navigate(user.role === 'admin' ? '/admin/dashboard' : '/farmer/dashboard');
    } catch (err: any) {
      toast(err.message || 'Login failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (role: 'farmer' | 'admin') => {
    if (role === 'admin') {
      setEmail('admin@agrismart.in');
      setPassword('Admin@123');
    } else {
      setEmail('ravi.farmer@agrismart.in');
      setPassword('Farmer@123');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-emerald-50 via-stone-50 to-amber-50/40 p-4 dark:from-stone-950 dark:via-stone-900 dark:to-emerald-950/30">
      <div className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-8 shadow-xl dark:border-stone-800 dark:bg-stone-900">
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to AgriSmart Home
        </Link>

        <div className="mt-4 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-700 text-white">
            <Sprout className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold">Sign In</h1>
            <p className="text-xs text-stone-500">Access your Farmer or Administrator workspace</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-stone-600 dark:text-stone-400">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none dark:border-stone-700 dark:bg-stone-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-stone-600 dark:text-stone-400">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none dark:border-stone-700 dark:bg-stone-800"
            />
          </div>

          <button
            disabled={submitting}
            type="submit"
            className="w-full rounded-xl bg-emerald-700 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-800 disabled:opacity-50"
          >
            {submitting ? 'Signing in...' : 'Sign In to AgriSmart'}
          </button>
        </form>

        <div className="mt-5 rounded-2xl border border-stone-200 bg-stone-50 p-3.5 dark:border-stone-800 dark:bg-stone-800/50">
          <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">Sample Demo Credentials</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fillDemo('farmer')}
              className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
            >
              Demo Farmer
            </button>
            <button
              type="button"
              onClick={() => fillDemo('admin')}
              className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
            >
              Demo Admin
            </button>
          </div>
        </div>

        <p className="mt-5 text-center text-sm text-stone-600 dark:text-stone-400">
          New farmer?{' '}
          <Link to="/register" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-400">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    village: '',
    district: 'Warangal',
    state: 'Telangana',
    preferred_language: 'en',
    primary_crops: 'Paddy, Cotton',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await register(form);
      toast('Farmer account created successfully!', 'success');
      navigate('/farmer/dashboard');
    } catch (err: any) {
      toast(err.message || 'Registration failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-emerald-50 via-stone-50 to-amber-50/40 p-4 dark:from-stone-950 dark:via-stone-900 dark:to-emerald-950/30">
      <div className="w-full max-w-lg rounded-3xl border border-stone-200 bg-white p-8 shadow-xl dark:border-stone-800 dark:bg-stone-900">
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
        </Link>
        <h1 className="mt-3 text-2xl font-extrabold">Farmer Registration</h1>
        <p className="text-xs text-stone-500">Register your farm profile to access crop tracking, weather, and advisories.</p>

        <form onSubmit={handleSubmit} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold uppercase text-stone-500">Full Name</label>
            <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Email</label>
            <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Phone</label>
            <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Password (min 6 chars)</label>
            <input required minLength={6} type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Preferred Language</label>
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
          <div className="sm:col-span-2">
            <button disabled={submitting} type="submit" className="w-full rounded-xl bg-emerald-700 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50">
              {submitting ? 'Creating Account...' : 'Create Farmer Account'}
            </button>
          </div>
        </form>

        <p className="mt-4 text-center text-sm text-stone-600 dark:text-stone-400">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-emerald-700 hover:underline dark:text-emerald-400">Sign In</Link>
        </p>
      </div>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14">
      <Link to="/" className="text-sm font-semibold text-emerald-700 hover:underline">← Back to Home</Link>
      <h1 className="mt-4 text-3xl font-bold">Privacy Policy</h1>
      <p className="mt-4 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
        AgriSmart collects only the farm, field, crop cycle, irrigation, and financial data explicitly entered by registered users
        to provide personalized agricultural analytics and advisories. Passwords are encrypted using bcrypt, and API access is
        protected by signed JWT tokens. Coordinate data is used strictly for localized Open-Meteo weather forecasts.
      </p>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14">
      <Link to="/" className="text-sm font-semibold text-emerald-700 hover:underline">← Back to Home</Link>
      <h1 className="mt-4 text-3xl font-bold">Terms & Conditions</h1>
      <p className="mt-4 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
        Crop suitability scores in AgriSmart are generated using a deterministic rule-based agronomic matrix and are intended as
        advisory guidance alongside local soil laboratory tests and Agricultural Extension Officer consultation. Market price
        entries display their data source and date and should be verified at your local APMC mandi prior to transactions.
      </p>
    </div>
  );
}
