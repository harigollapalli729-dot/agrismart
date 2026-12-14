import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sprout, Compass, CloudSun, Droplets, TrendingUp, Wallet, Landmark,
  ShieldCheck, ArrowRight, CheckCircle2, PhoneCall, Mail, MapPin, Languages, Sun, Moon
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useTheme } from '../../context/ThemeContext';
import { useLang } from '../../context/LangContext';

export function LandingPage() {
  const { dark, toggleTheme } = useTheme();
  const { t, toggleLang } = useLang();
  const [overview, setOverview] = useState<{ crops: any[]; stats: any } | null>(null);
  const [contactSent, setContactSent] = useState(false);

  useEffect(() => {
    apiRequest<{ crops: any[]; stats: any }>('/public/overview')
      .then(setOverview)
      .catch(() => {});
  }, []);

  const features = [
    {
      icon: Compass,
      title: 'Rule-Based Crop Advisory',
      desc: 'Deterministic suitability scoring across soil type, pH, temperature, rainfall, humidity, season, and water availability.',
    },
    {
      icon: CloudSun,
      title: 'Live Weather & Advisories',
      desc: 'Real-time Open-Meteo 7-day forecast with rainfall probability, wind alerts, and cached offline fallback.',
    },
    {
      icon: Droplets,
      title: 'Smart Irrigation Scheduler',
      desc: 'Plan field irrigation cycles, enable reminders, mark completions, and track water consumption in liters.',
    },
    {
      icon: Wallet,
      title: 'Expense, Harvest & Profit',
      desc: 'Track seeds, labour, machinery, and sales with automatic Net Profit = Revenue − Expenses calculation.',
    },
    {
      icon: TrendingUp,
      title: 'Market Price Benchmarks',
      desc: 'Monitor crop-wise minimum, modal, and maximum mandi prices alongside historical trends.',
    },
    {
      icon: Landmark,
      title: 'Government Schemes Portal',
      desc: 'Explore verified schemes like PM-KISAN, PMFBY, PMKSY, and Soil Health Card with eligibility checklists.',
    },
  ];

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-white/90 backdrop-blur-md dark:border-stone-800 dark:bg-stone-950/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white shadow">
              <Sprout className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-extrabold text-emerald-800 dark:text-emerald-400">AgriSmart</span>
              <span className="hidden text-xs text-stone-500 sm:block">{t.tagline}</span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-stone-700 dark:text-stone-300 md:flex">
            <a href="#about" className="hover:text-emerald-700">About</a>
            <a href="#features" className="hover:text-emerald-700">{t.nav.features}</a>
            <a href="#crops" className="hover:text-emerald-700">{t.nav.crops}</a>
            <a href="#resources" className="hover:text-emerald-700">{t.nav.resources}</a>
            <a href="#contact" className="hover:text-emerald-700">{t.nav.contact}</a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleLang}
              className="flex items-center gap-1 rounded-xl border border-stone-200 px-2.5 py-1.5 text-xs font-semibold dark:border-stone-700"
            >
              <Languages className="h-3.5 w-3.5 text-emerald-700" />
              {t.common.language}
            </button>
            <button
              onClick={toggleTheme}
              className="rounded-xl border border-stone-200 p-2 dark:border-stone-700"
              aria-label="Toggle dark mode"
            >
              {dark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link
              to="/login"
              className="rounded-xl border border-emerald-700 px-3.5 py-1.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500 dark:text-emerald-400 dark:hover:bg-emerald-950"
            >
              {t.nav.login}
            </Link>
            <Link
              to="/register"
              className="rounded-xl bg-emerald-700 px-4 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800"
            >
              {t.nav.register}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-emerald-900 via-emerald-800 to-stone-900 px-4 py-20 text-white sm:px-6 lg:py-28">
        <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-700/40 px-3.5 py-1 text-xs font-semibold text-emerald-100">
              <ShieldCheck className="h-4 w-4 text-emerald-300" />
              Production-Ready Smart Agriculture Platform
            </div>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              Cultivate Smarter. Harvest Better. Grow Profitably.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-emerald-100/90 sm:text-lg">
              AgriSmart unifies field mapping, crop growth timelines, deterministic rule-based crop recommendations,
              live Open-Meteo weather advisories, irrigation scheduling, and farm profit analytics in English & Telugu.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-6 py-3 text-sm font-bold text-stone-950 shadow-lg hover:bg-amber-300"
              >
                Start Farmer Account <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-6 py-3 text-sm font-semibold text-white hover:bg-white/20"
              >
                Login Portal (Demo Available)
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur-md">
              <p className="text-3xl font-extrabold text-amber-300">{overview?.stats?.supported_crops ?? 10}+</p>
              <p className="mt-1 text-sm text-emerald-100">Supported Crops & Advisory Rules</p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur-md">
              <p className="text-3xl font-extrabold text-emerald-300">{overview?.stats?.active_schemes ?? 5}+</p>
              <p className="mt-1 text-sm text-emerald-100">Verified Govt Farmer Schemes</p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur-md">
              <p className="text-3xl font-extrabold text-sky-300">7-Day</p>
              <p className="mt-1 text-sm text-emerald-100">Live Open-Meteo Forecast & Alerts</p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur-md">
              <p className="text-3xl font-extrabold text-white">EN / తె</p>
              <p className="mt-1 text-sm text-emerald-100">Bilingual English & Telugu UI</p>
            </div>
          </div>
        </div>
      </section>

      {/* About & Benefits */}
      <section id="about" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">
              About AgriSmart
            </span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">
              Built for Real-World Farm Operations & Agricultural Extension
            </h2>
            <p className="mt-4 text-stone-600 dark:text-stone-300 leading-relaxed">
              Smallholder and commercial farmers often manage land records, irrigation timing, input expenses, and harvest sales
              across fragmented notebooks. AgriSmart replaces guesswork with structured digital records backed by Neon PostgreSQL
              and a Go + Gin REST API.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              'Complete multi-field soil & crop lifecycle tracking',
              'Transparent rule-based crop suitability scoring (no black-box AI)',
              'Automated Net Profit & crop-wise financial reports (PDF & CSV)',
              'Admin governance for market benchmarks, schemes & advisories',
            ].map((b) => (
              <div key={b} className="flex items-start gap-3 rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <p className="text-sm font-medium">{b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="bg-white py-16 dark:bg-stone-900/50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-3xl font-bold">Core Platform Modules</h2>
            <p className="mt-2 text-stone-600 dark:text-stone-400">
              Every module is connected end-to-end to live backend APIs and persistent PostgreSQL storage.
            </p>
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="rounded-2xl border border-stone-200 bg-stone-50/70 p-6 transition hover:border-emerald-400 dark:border-stone-800 dark:bg-stone-900">
                  <div className="inline-flex rounded-xl bg-emerald-100 p-3 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold">{f.title}</h3>
                  <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Crop Information */}
      <section id="crops" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold">Supported Crop Catalog</h2>
            <p className="mt-1 text-stone-600 dark:text-stone-400">
              Live data from our PostgreSQL crop master database across Kharif, Rabi, and Annual seasons.
            </p>
          </div>
          <Link to="/register" className="text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-400">
            Run Suitability Check →
          </Link>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {(overview?.crops || []).slice(0, 10).map((c) => (
            <div key={c.id} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-stone-800 dark:bg-stone-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-emerald-700 dark:text-emerald-400">{c.season}</span>
                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] dark:bg-stone-800">{c.duration_days}d</span>
              </div>
              <h3 className="mt-2 font-bold text-stone-900 dark:text-stone-50">{c.name}</h3>
              <p className="text-xs text-stone-500">{c.telugu_name}</p>
              <p className="mt-2 text-xs text-stone-600 dark:text-stone-400">
                Soil: {c.ideal_soil_types}
              </p>
              <p className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                Est. {c.expected_yield_per_acre} {c.yield_unit}/acre
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Resources & Contact */}
      <section id="resources" className="bg-emerald-950 px-4 py-16 text-white sm:px-6">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-2" id="contact">
          <div>
            <h2 className="text-3xl font-bold">Agricultural Resources & Helpline</h2>
            <p className="mt-3 text-emerald-100/80">
              Access verified government agricultural portals, Soil Health Card guidance, and Kisan Call Center support.
            </p>
            <div className="mt-6 space-y-3 text-sm text-emerald-100">
              <p className="flex items-center gap-2"><PhoneCall className="h-4 w-4 text-amber-300" /> Kisan Helpline: 1800-180-1551 (Toll-Free)</p>
              <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-amber-300" /> support@agrismart.in</p>
              <p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-amber-300" /> AgriSmart Extension Center, Hyderabad, Telangana</p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setContactSent(true);
            }}
            className="rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur-md"
          >
            <h3 className="text-lg font-bold">Contact Agricultural Support</h3>
            {contactSent ? (
              <div className="mt-4 rounded-xl bg-emerald-500/20 p-4 text-sm text-emerald-100">
                Thank you! Your inquiry has been noted. Register or sign in for full crop & field advisory tracking.
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <input required placeholder="Your Name" className="w-full rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-sm placeholder:text-emerald-200/70" />
                <input required type="email" placeholder="Email Address" className="w-full rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-sm placeholder:text-emerald-200/70" />
                <textarea required rows={3} placeholder="How can our advisory team help?" className="w-full rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-sm placeholder:text-emerald-200/70" />
                <button type="submit" className="rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-stone-950 hover:bg-amber-300">
                  Send Message
                </button>
              </div>
            )}
          </form>
        </div>
      </section>

      <footer className="border-t border-stone-200 bg-white px-4 py-6 text-sm text-stone-600 dark:border-stone-800 dark:bg-stone-950 dark:text-stone-400">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <p>© {new Date().getFullYear()} AgriSmart — Smart Agriculture Management & Crop Advisory System.</p>
          <div className="flex gap-5">
            <Link to="/privacy" className="hover:text-emerald-700">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-emerald-700">Terms & Conditions</Link>
            <Link to="/login" className="hover:text-emerald-700">Login</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
