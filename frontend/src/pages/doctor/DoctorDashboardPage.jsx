import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, ClipboardList, Users, MessageSquare } from 'lucide-react';
import { consultationsApi, schedulesApi, usersApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import StatCard from '../../components/StatCard';
import { ModeBadge, StatusBadge } from '../../components/Badge';

export default function DoctorDashboardPage() {
  const { user } = useAuth();
  const [consultations, setConsultations] = useState([]);
  const [scheduleCount, setScheduleCount] = useState(0);
  const [patientCount, setPatientCount] = useState(0);

  useEffect(() => {
    Promise.all([
      consultationsApi.list(),
      schedulesApi.list(),
      usersApi.listDoctorPatients(),
    ]).then(([cRes, sRes, pRes]) => {
      setConsultations(cRes.data || []);
      setScheduleCount((sRes.data || []).filter((s) => s.isAvailable && !s.isBooked).length);
      setPatientCount((pRes.data || []).length);
    });
  }, []);

  const activeConsultations = consultations.filter((c) => c.status === 'active' || c.status === 'scheduled');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#172554]">Selamat Datang, {user?.name}</h2>
        <p className="text-sm text-slate-500">
          {user?.specialization || 'Dokter Konsultan'} — Panel konsultasi telemedis real-time.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Konsultasi Aktif" value={activeConsultations.length} subtitle="Menunggu & berlangsung" icon={ClipboardList} accent="blue" />
        <StatCard title="Slot Jadwal Tersedia" value={scheduleCount} subtitle="Terbuka untuk booking" icon={CalendarClock} accent="green" />
        <StatCard title="Total Pasien" value={patientCount} subtitle="Pasien terdaftar" icon={Users} accent="navy" />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#172554]">Konsultasi Aktif Anda</h3>
          <Link to="/doctor/consultations" className="text-xs text-[#2563EB] font-medium hover:underline">
            Lihat Semua
          </Link>
        </div>
        <div className="divide-y divide-slate-100">
          {activeConsultations.map((c) => (
            <div key={c.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-sm text-[#1E293B]">{c.patient?.name}</p>
                  <ModeBadge mode={c.chatMode} />
                  <StatusBadge status={c.status} />
                </div>
                <p className="text-xs text-slate-500 mt-1">{c.chiefComplaint || 'Tidak ada keluhan tertulis'}</p>
              </div>
              {c.conversation && (
                <Link
                  to={`/doctor/chat/${c.conversation.id}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-medium hover:bg-blue-700"
                >
                  <MessageSquare className="w-4 h-4" /> Masuk Ruang Chat
                </Link>
              )}
            </div>
          ))}
          {activeConsultations.length === 0 && (
            <div className="p-8 text-center text-sm text-slate-400">Belum ada konsultasi aktif saat ini.</div>
          )}
        </div>
      </div>
    </div>
  );
}
