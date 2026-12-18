import React from 'react';

const STYLES = {
  blue: 'bg-blue-50 text-[#2563EB] border-blue-200',
  navy: 'bg-slate-100 text-[#172554] border-slate-300',
  green: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
  amber: 'bg-amber-50 text-[#F59E0B] border-amber-200',
  red: 'bg-red-50 text-[#DC2626] border-red-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
};

export default function Badge({ children, variant = 'slate', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
        STYLES[variant] || STYLES.slate
      } ${className}`}
    >
      {children}
    </span>
  );
}

export function ModeBadge({ mode }) {
  if (mode === 'websocket_only') {
    return <Badge variant="amber">WebSocket Only</Badge>;
  }
  return <Badge variant="blue">Hybrid (REST + WS)</Badge>;
}

export function StatusBadge({ status }) {
  const map = {
    active: { variant: 'green', label: 'Aktif' },
    running: { variant: 'blue', label: 'Berjalan' },
    scheduled: { variant: 'blue', label: 'Terjadwal' },
    planned: { variant: 'slate', label: 'Terencana' },
    completed: { variant: 'navy', label: 'Selesai' },
    cancelled: { variant: 'red', label: 'Dibatalkan' },
    failed: { variant: 'red', label: 'Gagal' },
  };
  const cfg = map[status] || { variant: 'slate', label: status };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
