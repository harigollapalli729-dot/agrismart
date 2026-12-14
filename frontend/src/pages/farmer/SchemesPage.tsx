import React, { useEffect, useState } from 'react';
import { ExternalLink, Search, Landmark } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { Badge } from '../../components/ui/Primitives';

export function SchemesPage() {
  const [schemes, setSchemes] = useState<any[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    apiRequest(`/schemes?status=Active&search=${encodeURIComponent(search)}`).then((r) => setSchemes(r.items || []));
  }, [search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Agricultural Government Schemes</h1>
          <p className="text-sm text-stone-500">Verified subsidies, crop insurance, credit, and soil health support programs.</p>
        </div>
        <div className="relative min-w-[240px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search schemes..." className="w-full rounded-xl border border-stone-300 bg-white pl-9 pr-3 py-2 text-sm dark:border-stone-700 dark:bg-stone-900" />
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {schemes.map((s) => (
          <div key={s.id} className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Landmark className="h-5 w-5 text-emerald-700" />
                  <h2 className="text-base font-bold">{s.scheme_name}</h2>
                </div>
                <Badge variant="green">{s.category}</Badge>
              </div>
              <p className="mt-2.5 text-sm text-stone-600 dark:text-stone-300">{s.description}</p>
              <div className="mt-4 space-y-2 text-xs">
                <p><strong>Eligibility:</strong> {s.eligibility_criteria}</p>
                <p><strong>Required Documents:</strong> {s.required_documents}</p>
                <p><strong>Application Process:</strong> {s.application_process}</p>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3 text-xs dark:border-stone-800">
              <span className="text-stone-500">Last Verified: {s.last_verified_date}</span>
              <a
                href={s.official_website}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline dark:text-emerald-400"
              >
                Official Portal <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
