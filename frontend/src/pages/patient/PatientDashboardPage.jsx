import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Stethoscope, CalendarClock, MessageSquare, FileHeart } from 'lucide-react';
import { consultationsApi, medicalRecordsApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import StatCard from '../../components/StatCard';
import { ModeBadge, StatusBadge } from '../../components/Badge';

export default function PatientDashboardPage() {
  const { user } = useAuth();
  const [consultations, setConsultations] = useState([]);
  const [recordCount, setRecordCount] = useState(0);

  useEffect(() => {
    Promise.all([consultationsApi.list(), medicalRecordsApi.list()]).then(([cRes, rRes]) => {
      setConsultations(cRes.data || []);
      setRecordCount((rRes.data || []).length);
    });
  }, []);

  const activeConsultations = consultations.filter((c) => c.status === 'active' || c.status === 'scheduled');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172554]">Halo, {user?.name}</h2>
          <p className="text-sm text-slate-500">
            Layanan konsultasi kesehatan online berbasis arsitektur Hybrid & WebSocket.
          </p>
        </div>
        <Link
          to="/patient/booking"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-blue-700"
        >
          <CalendarClock className="w-4 h-4" /> Buat Janji Konsultasi
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Konsultasi Aktif" value={activeConsultations.length} subtitle="Siap chat dengan dokter" icon={MessageSquare} accent="blue" />
        <StatCard title="Total Konsultasi" value={consultations.length} subtitle="Aktif & riwayat" icon={Stethoscope} accent="green" />
        <StatCard title="Rekam Medis" value={recordCount} subtitle="Catatan dokter" icon={FileHeart} accent="navy" />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#172554]">Konsultasi Aktif Anda</h3>
          <Link to="/patient/consultations" className="text-xs text-[#2563EB] font-medium hover:underline">
            Lihat Semua
          </Link>
        </div>
        <div className="divide-y divide-slate-100">
          {activeConsultations.map((c) => (
            <div key={c.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-sm text-[#1E293B]">{c.doctor?.name}</p>
                  <ModeBadge mode={c.chatMode} />
                  <StatusBadge status={c.status} />
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {c.doctor?.specialization} • {c.chiefComplaint || 'Konsultasi umum'}
                </p>
              </div>
              {c.conversation && (
                <Link
                  to={`/patient/chat/${c.conversation.id}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-medium hover:bg-blue-700"
                >
                  <MessageSquare className="w-4 h-4" /> Masuk Chat
                </Link>
              )}
            </div>
          ))}
          {activeConsultations.length === 0 && (
            <div className="p-8 text-center text-sm text-slate-400">
              Anda belum memiliki konsultasi aktif. Silakan pilih dokter dan pesan jadwal.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
