import React from 'react';

export default function StatCard({ title, value, subtitle, icon: Icon, accent = 'blue' }) {
  const accentStyles = {
    blue: 'bg-blue-50 text-[#2563EB]',
    green: 'bg-emerald-50 text-[#16A34A]',
    amber: 'bg-amber-50 text-[#F59E0B]',
    red: 'bg-red-50 text-[#DC2626]',
    navy: 'bg-slate-100 text-[#172554]',
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{title}</p>
        <p className="text-2xl font-bold text-[#1E293B] mt-1.5 truncate">{value}</p>
        {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
      </div>
      {Icon && (
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${accentStyles[accent] || accentStyles.blue}`}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </div>
  );
}
