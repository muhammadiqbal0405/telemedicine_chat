import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { CalendarClock, Stethoscope } from 'lucide-react';
import { doctorsApi, consultationsApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Modal from '../../components/Modal';

export default function DoctorDetailPage() {
  const { doctorId } = useParams();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [doctor, setDoctor] = useState(null);
  const [selectedSchedule, setSelectedSchedule] = useState(null);
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [chatMode, setChatMode] = useState('hybrid');
  const [submitting, setSubmitting] = useState(false);

  const loadDetail = () => {
    doctorsApi
      .detail(doctorId)
      .then((res) => setDoctor(res.data))
      .catch(() => addToast('Gagal memuat detail dokter.', 'error'));
  };

  useEffect(() => {
    loadDetail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doctorId]);

  const handleBook = async (e) => {
    e.preventDefault();
    if (!selectedSchedule) return;
    setSubmitting(true);
    try {
      const res = await consultationsApi.book({
        scheduleId: selectedSchedule.id,
        chiefComplaint,
        chatMode,
      });
      addToast('Konsultasi berhasil dipesan!', 'success');
      setSelectedSchedule(null);
      const convId = res.data?.conversation?.id;
      if (convId) {
        navigate(`/patient/chat/${convId}`);
      } else {
        navigate('/patient/consultations');
      }
    } catch (err) {
      addToast(err.response?.data?.message || 'Slot jadwal sudah tidak tersedia.', 'error');
      loadDetail();
    } finally {
      setSubmitting(false);
    }
  };

  if (!doctor) {
    return <div className="text-sm text-slate-500 py-8">Memuat profil dokter...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 flex items-start gap-4">
        <div className="w-14 h-14 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
          <Stethoscope className="w-7 h-7" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-[#172554]">{doctor.name}</h2>
          <p className="text-sm text-[#2563EB] font-medium">{doctor.specialization}</p>
          <p className="text-xs text-slate-500 mt-1">Nomor STR: {doctor.strNumber || '-'}</p>
          <p className="text-sm text-slate-600 mt-3">{doctor.bio}</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
        <h3 className="text-base font-semibold text-[#172554] mb-4 flex items-center gap-2">
          <CalendarClock className="w-5 h-5 text-[#2563EB]" /> Jadwal Konsultasi Tersedia
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {(doctor.schedules || []).map((slot) => (
            <button
              key={slot.id}
              onClick={() => setSelectedSchedule(slot)}
              className="p-4 rounded-xl border border-slate-200 hover:border-[#2563EB] hover:bg-blue-50/40 text-left transition"
            >
              <p className="text-sm font-semibold text-[#172554]">
                {new Date(slot.scheduleDate).toLocaleDateString('id-ID', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </p>
              <p className="text-xs font-mono text-[#2563EB] mt-1">
                {slot.startTime} - {slot.endTime}
              </p>
              <p className="text-[11px] text-[#16A34A] mt-2 font-medium">Klik untuk Pesan Slot →</p>
            </button>
          ))}
          {(doctor.schedules || []).length === 0 && (
            <p className="col-span-full text-sm text-slate-400">Tidak ada slot jadwal tersedia saat ini.</p>
          )}
        </div>
      </div>

      <Modal
        open={Boolean(selectedSchedule)}
        onClose={() => setSelectedSchedule(null)}
        title="Konfirmasi Pemesanan Konsultasi"
      >
        {selectedSchedule && (
          <form onSubmit={handleBook} className="space-y-4">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p><strong>Dokter:</strong> {doctor.name}</p>
              <p>
                <strong>Waktu:</strong> {new Date(selectedSchedule.scheduleDate).toLocaleDateString('id-ID')} ({selectedSchedule.startTime} - {selectedSchedule.endTime})
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Keluhan Utama *</label>
              <textarea
                rows={3}
                required
                placeholder="Jelaskan keluhan kesehatan Anda (data fiktif penelitian)..."
                value={chiefComplaint}
                onChange={(e) => setChiefComplaint(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Mode Komunikasi Penelitian</label>
              <select
                value={chatMode}
                onChange={(e) => setChatMode(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="hybrid">Mode A — Hybrid (REST + WebSocket)</option>
                <option value="websocket_only">Mode B — WebSocket Only</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedSchedule(null)}
                className="px-4 py-2 text-sm rounded-lg border border-slate-300"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-sm rounded-lg bg-[#2563EB] text-white font-medium hover:bg-blue-700 disabled:opacity-50"
              >
                {submitting ? 'Memesan...' : 'Pesan Sekarang'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
