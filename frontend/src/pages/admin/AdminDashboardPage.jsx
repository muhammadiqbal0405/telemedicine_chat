import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Stethoscope, ClipboardList, FlaskConical, ArrowRight, Activity } from 'lucide-react';
import { usersApi, consultationsApi, experimentsApi, systemApi } from '../../services/api';
import StatCard from '../../components/StatCard';
import { ModeBadge, StatusBadge } from '../../components/Badge';

export default function AdminDashboardPage() {
  const [stats, setStats] = useState({
    users: 0,
    doctors: 0,
    consultations: 0,
    experiments: 0,
    defaultChatMode: 'hybrid',
  });
  const [recentConsultations, setRecentConsultations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [uRes, cRes, eRes, sRes] = await Promise.all([
          usersApi.list(),
          consultationsApi.list(),
          experimentsApi.list(),
          systemApi.getSettings(),
        ]);
        const users = uRes.data || [];
        const consultations = cRes.data || [];
        const experiments = eRes.data || [];

        setStats({
          users: users.length,
          doctors: users.filter((u) => u.role === 'doctor').length,
          consultations: consultations.length,
          experiments: experiments.length,
          defaultChatMode: sRes.data?.defaultChatMode || 'hybrid',
        });
        setRecentConsultations(consultations.slice(0, 6));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return <div className="text-sm text-slate-500 py-8">Memuat dashboard administrator...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172554]">Admin & Research Control Center</h2>
          <p className="text-sm text-slate-500">
            Ringkasan operasional sistem telemedis dan eksperimen arsitektur Hybrid vs WebSocket Only.
          </p>
        </div>
        <div className="flex items-center gap-2 bg-white border border-slate-200 px-3.5 py-2 rounded-xl">
          <Activity className="w-4 h-4 text-[#2563EB]" />
          <span className="text-xs text-slate-600">Default Mode:</span>
          <ModeBadge mode={stats.defaultChatMode} />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Pengguna" value={stats.users} subtitle="Admin, Dokter & Pasien" icon={Users} accent="blue" />
        <StatCard title="Dokter Terdaftar" value={stats.doctors} subtitle="Konsultan aktif" icon={Stethoscope} accent="green" />
        <StatCard title="Total Konsultasi" value={stats.consultations} subtitle="Sesi Hybrid & WS-Only" icon={ClipboardList} accent="navy" />
        <StatCard title="Eksperimen Penelitian" value={stats.experiments} subtitle="Terekam di PostgreSQL" icon={FlaskConical} accent="amber" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-semibold text-[#172554] text-sm">Konsultasi Terbaru</h3>
            <Link to="/admin/consultations" className="text-xs text-[#2563EB] font-medium inline-flex items-center gap-1 hover:underline">
              Lihat semua <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Dokter</th>
                  <th className="px-4 py-3">Pasien</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentConsultations.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-medium text-[#1E293B]">{c.doctor?.name}</td>
                    <td className="px-4 py-3 text-slate-600">{c.patient?.name}</td>
                    <td className="px-4 py-3"><ModeBadge mode={c.chatMode} /></td>
                    <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
                  </tr>
                ))}
                {recentConsultations.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-slate-400">Belum ada konsultasi.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
          <h3 className="font-semibold text-[#172554] text-sm">Akses Cepat Penelitian</h3>
          <Link
            to="/admin/research"
            className="block p-3.5 rounded-xl border border-slate-200 hover:border-[#2563EB] hover:bg-blue-50/40 transition"
          >
            <p className="text-sm font-semibold text-[#172554]">Research Metrics Dashboard</p>
            <p className="text-xs text-slate-500 mt-0.5">Grafik Recharts Hybrid vs WebSocket Only & Konsistensi</p>
          </Link>
          <Link
            to="/admin/experiments"
            className="block p-3.5 rounded-xl border border-slate-200 hover:border-[#2563EB] hover:bg-blue-50/40 transition"
          >
            <p className="text-sm font-semibold text-[#172554]">Kelola Eksperimen</p>
            <p className="text-xs text-slate-500 mt-0.5">Buat skenario uji, catat gangguan, & ekspor JSON</p>
          </Link>
          <Link
            to="/admin/logs"
            className="block p-3.5 rounded-xl border border-slate-200 hover:border-[#2563EB] hover:bg-blue-50/40 transition"
          >
            <p className="text-sm font-semibold text-[#172554]">Log Instrumentasi JSON</p>
            <p className="text-xs text-slate-500 mt-0.5">Audit event pesan, sequence, dan waktu pemulihan</p>
          </Link>
        </div>
      </div>
    </div>
  );
}
