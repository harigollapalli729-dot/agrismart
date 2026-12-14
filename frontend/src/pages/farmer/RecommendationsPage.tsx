import React, { useEffect, useState } from 'react';
import { Compass, Info, CheckCircle2, AlertTriangle } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { Badge } from '../../components/ui/Primitives';

export function RecommendationsPage() {
  const { toast } = useToast();
  const [form, setForm] = useState({
    soil_type: 'Alluvial',
    soil_ph: '6.6',
    temperature_c: '29',
    rainfall_mm: '1100',
    humidity_pct: '72',
    season: 'Kharif',
    water_availability: 'High',
  });
  const [response, setResponse] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const loadHistory = () => {
    apiRequest('/recommendations/history').then((res) => setHistory(res.items || [])).catch(() => {});
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiRequest('/recommendations/evaluate', {
        method: 'POST',
        body: JSON.stringify({
          soil_type: form.soil_type,
          soil_ph: parseFloat(form.soil_ph),
          temperature_c: parseFloat(form.temperature_c),
          rainfall_mm: parseFloat(form.rainfall_mm),
          humidity_pct: parseFloat(form.humidity_pct),
          season: form.season,
          water_availability: form.water_availability,
        }),
      });
      setResponse(res);
      toast(`Top match: ${res.top_crop} (${res.top_score}/100)`, 'success');
      loadHistory();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Smart Crop Recommendation System</h1>
        <p className="text-sm text-stone-500">
          Rule-based suitability analysis across Paddy, Wheat, Maize, Cotton, Sugarcane, Groundnut, Chilli, Tomato, Banana, and Pulses.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <div>
          <strong>Transparent Rule-Based Methodology (Non-ML):</strong> Suitability scores are computed deterministically
          from database-stored agronomic rules (`crop_recommendation_rules`) weighted across soil type, pH, temperature,
          rainfall, humidity, season, and water availability. Administrators can tune thresholds anytime.
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={handleEvaluate} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs space-y-3.5 dark:border-stone-800 dark:bg-stone-900">
          <h2 className="text-base font-bold flex items-center gap-2"><Compass className="h-4 w-4 text-emerald-700" /> Field & Climate Inputs</h2>
          <div>
            <label className="text-xs font-semibold uppercase text-stone-500">Soil Type</label>
            <select value={form.soil_type} onChange={(e) => setForm({ ...form, soil_type: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800">
              {['Alluvial', 'Black', 'Red', 'Loamy', 'Sandy Loam', 'Clay', 'Clay Loam'].map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold uppercase text-stone-500">Soil pH</label>
              <input type="number" step="0.1" min="0" max="14" value={form.soil_ph} onChange={(e) => setForm({ ...form, soil_ph: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
            </div>
            <div>
              <label className="text-xs font-semibold uppercase text-stone-500">Temp (°C)</label>
              <input type="number" step="0.5" value={form.temperature_c} onChange={(e) => setForm({ ...form, temperature_c: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold uppercase text-stone-500">Rainfall (mm)</label>
              <input type="number" step="10" value={form.rainfall_mm} onChange={(e) => setForm({ ...form, rainfall_mm: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
            </div>
            <div>
              <label className="text-xs font-semibold uppercase text-stone-500">Humidity (%)</label>
              <input type="number" min="0" max="100" value={form.humidity_pct} onChange={(e) => setForm({ ...form, humidity_pct: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold uppercase text-stone-500">Season</label>
              <select value={form.season} onChange={(e) => setForm({ ...form, season: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800">
                <option>Kharif</option>
                <option>Rabi</option>
                <option>Zaid</option>
                <option>Annual</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold uppercase text-stone-500">Water Availability</label>
              <select value={form.water_availability} onChange={(e) => setForm({ ...form, water_availability: e.target.value })} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-800">
                <option>High</option>
                <option>Moderate</option>
                <option>Low</option>
              </select>
            </div>
          </div>
          <button disabled={submitting} type="submit" className="w-full rounded-xl bg-emerald-700 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50">
            {submitting ? 'Evaluating Rules...' : 'Evaluate Suitable Crops'}
          </button>
        </form>

        <div className="lg:col-span-2 space-y-4">
          {!response ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white/60 p-10 text-center text-sm text-stone-500 dark:border-stone-700 dark:bg-stone-900/50">
              Submit your field parameters on the left to compute rule-based suitability scores across all 10 crops.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">Ranked Suitability Results ({response.method})</h2>
              </div>
              {response.results.map((r: any, idx: number) => (
                <div key={r.crop_name} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs dark:border-stone-800 dark:bg-stone-900">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                        #{idx + 1}
                      </span>
                      <h3 className="text-base font-bold">{r.crop_name}</h3>
                      <Badge variant={r.score >= 82 ? 'green' : r.score >= 65 ? 'blue' : 'amber'}>{r.suitability}</Badge>
                    </div>
                    <span className="text-lg font-extrabold text-emerald-700 dark:text-emerald-400">{r.score} / 100</span>
                  </div>
                  <p className="mt-2 text-xs text-stone-600 dark:text-stone-300">{r.explanation}</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2 text-xs">
                    <div className="space-y-1">
                      {(r.matched_factors || []).slice(0, 3).map((m: string, i: number) => (
                        <p key={i} className="flex items-start gap-1.5 text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {m}
                        </p>
                      ))}
                    </div>
                    <div className="space-y-1">
                      {(r.limiting_factors || []).slice(0, 3).map((l: string, i: number) => (
                        <p key={i} className="flex items-start gap-1.5 text-amber-700 dark:text-amber-400">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {l}
                        </p>
                      ))}
                    </div>
                  </div>
                  <p className="mt-2.5 rounded-xl bg-stone-50 p-2.5 text-xs text-stone-600 dark:bg-stone-800/70 dark:text-stone-300">
                    <strong>Growing Requirements:</strong> {r.growing_requirements}
                  </p>
                </div>
              ))}
            </div>
          )}

          {history.length > 0 && (
            <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
              <h3 className="text-sm font-bold">Recent Evaluations</h3>
              <div className="mt-3 space-y-2 text-xs">
                {history.slice(0, 5).map((h) => (
                  <div key={h.id} className="flex items-center justify-between border-b border-stone-100 pb-2 last:border-0 dark:border-stone-800">
                    <span>{h.soil_type} • pH {h.soil_ph} • {h.season} • {h.water_availability} water</span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">{h.top_crop} ({h.top_score})</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
