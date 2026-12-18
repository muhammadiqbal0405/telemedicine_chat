import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, CheckCircle } from 'lucide-react';
import { consultationsApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ModeBadge, StatusBadge } from '../../components/Badge';

export default function ConsultationsListPage({ filterType = 'active' }) {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [consultations, setConsultations] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await consultationsApi.list();
      const all = res.data || [];
      const filtered =
        filterType === 'history'
          ? all.filter((c) => c.status === 'completed' || c.status === 'cancelled')
          : all.filter((c) => c.status === 'active' || c.status === 'scheduled');
      setConsultations(filtered);
    } catch {
      addToast('Gagal memuat daftar konsultasi.', 'error');
    } finally {
      setLoading(false);
    }
  }, [filterType, addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusChange = async (id, status) => {
    try {
      await consultationsApi.updateStatus(id, status);
      addToast('Status konsultasi diperbarui.', 'success');
      loadData();
    } catch (err) {
      addToast(err.response?.data?.message || 'Gagal memperbarui status.', 'error');
    }
  };

  const baseChatPath = user.role === 'doctor' ? '/doctor/chat' : '/patient/chat';

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#172554]">
          {filterType === 'history' ? 'Riwayat Konsultasi' : 'Daftar Konsultasi Aktif'}
        </h2>
        <p className="text-sm text-slate-500">
          {filterType === 'history'
            ? 'Arsip sesi konsultasi yang telah selesai atau dibatalkan.'
            : 'Sesi konsultasi terjadwal dan aktif yang siap diakses.'}
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3">{user.role === 'doctor' ? 'Pasien' : 'Dokter'}</th>
              <th className="px-4 py-3">Keluhan</th>
              <th className="px-4 py-3">Jadwal</th>
              <th className="px-4 py-3">Mode</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {consultations.map((c) => {
              const person = user.role === 'doctor' ? c.patient : c.doctor;
              return (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-medium">
                    {person?.name}
                    {person?.specialization && (
                      <div className="text-xs text-slate-400">{person.specialization}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 max-w-xs truncate">
                    {c.chiefComplaint || '-'}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {new Date(c.scheduledAt).toLocaleString('id-ID')}
                  </td>
                  <td className="px-4 py-3"><ModeBadge mode={c.chatMode} /></td>
                  <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    {c.conversation && (
                      <Link
                        to={`${baseChatPath}/${c.conversation.id}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-medium hover:bg-blue-700"
                      >
                        <MessageSquare className="w-3.5 h-3.5" /> Buka Chat
                      </Link>
                    )}
                    {user.role === 'doctor' && c.status === 'active' && (
                      <button
                        onClick={() => handleStatusChange(c.id, 'completed')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-emerald-200 text-[#16A34A] text-xs font-medium hover:bg-emerald-50"
                      >
                        <CheckCircle className="w-3.5 h-3.5" /> Selesai
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {!loading && consultations.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                  Tidak ada data konsultasi.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
