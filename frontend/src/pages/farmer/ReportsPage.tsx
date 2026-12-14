import React, { useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { apiRequest, downloadReportCsv } from '../../lib/api';
import { exportReportPdf } from '../../lib/exportUtils';
import { useAuth } from '../../context/AuthContext';

const REPORT_TYPES = [
  { key: 'crop_production', label: 'Crop Production Report' },
  { key: 'expenses', label: 'Expense Report' },
  { key: 'revenue', label: 'Revenue Report' },
  { key: 'profit_loss', label: 'Profit & Loss Report' },
  { key: 'land_utilization', label: 'Land Utilization Report' },
  { key: 'irrigation', label: 'Irrigation Report' },
  { key: 'harvest', label: 'Harvest Report' },
  { key: 'seasonal_performance', label: 'Seasonal Performance Report' },
];

export function ReportsPage() {
  const { user } = useAuth();
  const [selected, setSelected] = useState('crop_production');
  const [report, setReport] = useState<any>(null);

  useEffect(() => {
    const scope = user?.role === 'admin' ? '?scope=all' : '';
    apiRequest(`/reports/${selected}${scope}`).then(setReport);
  }, [selected, user?.role]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Reports & Analytics Export</h1>
          <p className="text-sm text-stone-500">Preview live database reports and export as CSV or formatted PDF.</p>
        </div>
        {report && (
          <div className="flex gap-2">
            <button
              onClick={() => downloadReportCsv(selected, user?.role === 'admin' ? 'all' : '')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 px-3.5 py-2 text-xs font-bold hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-800"
            >
              <Download className="h-4 w-4" /> Export CSV
            </button>
            <button
              onClick={() => exportReportPdf(report.title, report.columns || [], report.rows || [], `agrismart_${selected}.pdf`)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
            >
              <FileText className="h-4 w-4" /> Export PDF
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {REPORT_TYPES.map((rt) => (
          <button
            key={rt.key}
            onClick={() => setSelected(rt.key)}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              selected === rt.key
                ? 'bg-emerald-700 text-white'
                : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300'
            }`}
          >
            {rt.label}
          </button>
        ))}
      </div>

      {report && (
        <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-xs dark:border-stone-800 dark:bg-stone-900">
          <div className="border-b border-stone-200 px-4 py-3 dark:border-stone-800">
            <h2 className="font-bold">{report.title} ({report.row_count} rows)</h2>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500 dark:border-stone-800 dark:bg-stone-800/60">
              <tr>
                {(report.columns || []).map((col: string) => (
                  <th key={col} className="px-4 py-3">{col}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {(report.rows || []).length === 0 ? (
                <tr><td colSpan={(report.columns || []).length} className="px-4 py-8 text-center text-stone-400">No rows available for this report.</td></tr>
              ) : (
                report.rows.map((row: string[], idx: number) => (
                  <tr key={idx}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-4 py-2.5">{cell}</td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
