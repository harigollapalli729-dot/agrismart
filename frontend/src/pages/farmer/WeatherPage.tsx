import React, { useEffect, useState } from 'react';
import { CloudSun, Droplets, Wind, Thermometer, AlertTriangle, RefreshCw, CheckCircle2 } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from 'recharts';
import { apiRequest } from '../../lib/api';
import { useToast } from '../../context/ToastContext';

const LOCATIONS = [
  { name: 'Warangal', lat: 17.9689, lon: 79.5941 },
  { name: 'Hyderabad', lat: 17.3850, lon: 78.4867 },
  { name: 'Karimnagar', lat: 18.4386, lon: 79.1288 },
  { name: 'Nizamabad', lat: 18.6725, lon: 78.0941 },
  { name: 'Guntur', lat: 16.3067, lon: 80.4365 },
  { name: 'Khammam', lat: 17.2473, lon: 80.1514 },
];

export function WeatherPage() {
  const { toast } = useToast();
  const [selectedLoc, setSelectedLoc] = useState(LOCATIONS[0]);
  const [weather, setWeather] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchWeather = async (loc = selectedLoc, refresh = false) => {
    setLoading(true);
    try {
      const data = await apiRequest(
        `/weather?location=${encodeURIComponent(loc.name)}&lat=${loc.lat}&lon=${loc.lon}${refresh ? '&refresh=true' : ''}`
      );
      setWeather(data);
      if (data.is_fallback_cache) {
        toast('Showing cached weather data (live API unreachable)', 'info');
      }
    } catch (err: any) {
      toast(err.message || 'Failed to load weather', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWeather(selectedLoc, false);
  }, [selectedLoc]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Weather Monitoring & Advisories</h1>
          <p className="text-sm text-stone-500">Live Open-Meteo 7-day forecast with agricultural alerts and offline DB cache fallback.</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={selectedLoc.name}
            onChange={(e) => {
              const found = LOCATIONS.find((l) => l.name === e.target.value) || LOCATIONS[0];
              setSelectedLoc(found);
            }}
            className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900"
          >
            {LOCATIONS.map((l) => <option key={l.name}>{l.name}</option>)}
          </select>
          <button
            onClick={() => fetchWeather(selectedLoc, true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      </div>

      {weather?.is_fallback_cache && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
          {weather.fetch_error} Last successful update: {new Date(weather.fetched_at).toLocaleString()}
        </div>
      )}

      {loading && !weather ? (
        <div className="h-40 animate-pulse rounded-2xl bg-stone-200 dark:bg-stone-800" />
      ) : weather ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-stone-200 bg-gradient-to-br from-emerald-700 to-emerald-900 p-5 text-white dark:border-stone-800">
              <p className="text-xs font-semibold uppercase text-emerald-200">{weather.location_name}</p>
              <p className="mt-2 text-4xl font-extrabold">{weather.temperature_c}°C</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-emerald-100">
                <CloudSun className="h-4 w-4" /> {weather.weather_condition}
              </p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
              <p className="text-xs font-semibold uppercase text-stone-500">Relative Humidity</p>
              <p className="mt-2 flex items-center gap-2 text-3xl font-bold"><Droplets className="h-6 w-6 text-sky-600" /> {weather.humidity_pct}%</p>
              <p className="mt-1 text-xs text-stone-500">Source: {weather.source_provider}</p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
              <p className="text-xs font-semibold uppercase text-stone-500">Rain Probability</p>
              <p className="mt-2 flex items-center gap-2 text-3xl font-bold"><Thermometer className="h-6 w-6 text-emerald-600" /> {weather.rainfall_probability_pct}%</p>
              <p className="mt-1 text-xs text-stone-500">Current Precip: {weather.rainfall_mm} mm</p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
              <p className="text-xs font-semibold uppercase text-stone-500">Wind Speed</p>
              <p className="mt-2 flex items-center gap-2 text-3xl font-bold"><Wind className="h-6 w-6 text-amber-600" /> {weather.wind_speed_kmh} km/h</p>
              <p className="mt-1 text-xs text-stone-500">Updated: {new Date(weather.fetched_at).toLocaleString()}</p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
              <h3 className="text-base font-bold">7-Day Temperature Outlook (°C)</h3>
              <div className="mt-4 h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={weather.forecast || []}>
                    <XAxis dataKey="date" fontSize={11} />
                    <YAxis fontSize={11} />
                    <Tooltip />
                    <Area type="monotone" dataKey="temp_max_c" stroke="#d97706" fill="#fef3c7" name="Max °C" />
                    <Area type="monotone" dataKey="temp_min_c" stroke="#15803d" fill="#dcfce7" name="Min °C" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
                <h3 className="text-base font-bold flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-amber-600" /> Weather Alerts</h3>
                <ul className="mt-3 space-y-2 text-sm">
                  {(weather.alerts || []).map((a: string, i: number) => (
                    <li key={i} className="rounded-xl bg-amber-50 p-2.5 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">{a}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
                <h3 className="text-base font-bold flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> Agricultural Advisories</h3>
                <ul className="mt-3 space-y-2 text-sm">
                  {(weather.advisories || []).map((adv: string, i: number) => (
                    <li key={i} className="rounded-xl bg-emerald-50 p-2.5 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">{adv}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
            <h3 className="text-base font-bold">Seven-Day Forecast Breakdown</h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
              {(weather.forecast || []).map((d: any) => (
                <div key={d.date} className="rounded-xl border border-stone-200 p-3 text-center dark:border-stone-800">
                  <p className="text-xs font-bold text-stone-500">{d.date}</p>
                  <p className="mt-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">{d.condition}</p>
                  <p className="mt-2 text-sm font-extrabold">{d.temp_max_c}° / {d.temp_min_c}°</p>
                  <p className="mt-1 text-[11px] text-sky-600">Rain: {d.rain_probability_pct}% ({d.rainfall_mm}mm)</p>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
