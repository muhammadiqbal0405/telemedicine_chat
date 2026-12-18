import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock } from 'lucide-react';
import { schedulesApi, consultationsApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export default function AppointmentBookingPage() {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [schedules, setSchedules] = useState([]);
  const [selectedScheduleId, setSelectedScheduleId] = useState('');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [chatMode, setChatMode] = useState('hybrid');
  const [submitting, setSubmitting] = useState(false);

  const loadSchedules = useCallback(async () => {
    const res = await schedulesApi.list({ onlyAvailable: true });
    const list = res.data || [];
    setSchedules(list);
    if (list.length > 0 && !selectedScheduleId) {
      setSelectedScheduleId(list[0].id);
    }
  }, [selectedScheduleId]);

  useEffect(() => {
    loadSchedules();
  }, [loadSchedules]);

  const handleBook = async (e) => {
    e.preventDefault();
    if (!selectedScheduleId) return;
    setSubmitting(true);
    try {
      const res = await consultationsApi.book({
        scheduleId: selectedScheduleId,
        chiefComplaint,
        chatMode,
      });
      addToast('Konsultasi berhasil dipesan!', 'success');
      const convId = res.data?.conversation?.id;
      navigate(convId ? `/patient/chat/${convId}` : '/patient/consultations');
    } catch (err) {
      addToast(err.response?.data?.message || 'Gagal memesan jadwal.', 'error');
      loadSchedules();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#172554]">Booking Jadwal Konsultasi</h2>
        <p className="text-sm text-slate-500">
          Pemesanan menggunakan transaksi PostgreSQL untuk mencegah bentrok antar pasien.
        </p>
      </div>

      <form onSubmit={handleBook} className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Pilih Dokter & Slot Tersedia *</label>
          <select
            required
            value={selectedScheduleId}
            onChange={(e) => setSelectedScheduleId(e.target.value)}
            className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl bg-white"
          >
            {schedules.map((s) => (
              <option key={s.id} value={s.id}>
                {s.doctor?.name} ({s.doctor?.specialization}) — {new Date(s.scheduleDate).toLocaleDateString('id-ID')} {s.startTime}-{s.endTime}
              </option>
            ))}
          </select>
          {schedules.length === 0 && (
            <p className="text-xs text-[#F59E0B] mt-1">Belum ada slot tersedia. Minta dokter membuat jadwal baru.</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Mode Komunikasi (Penelitian)</label>
          <select
            value={chatMode}
            onChange={(e) => setChatMode(e.target.value)}
            className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl bg-white"
          >
            <option value="hybrid">Mode A — Hybrid (REST API + WebSocket)</option>
            <option value="websocket_only">Mode B — WebSocket Only (Tanpa REST Recovery)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Keluhan Utama *</label>
          <textarea
            rows={4}
            required
            placeholder="Tuliskan keluhan kesehatan yang ingin dikonsultasikan..."
            value={chiefComplaint}
            onChange={(e) => setChiefComplaint(e.target.value)}
            className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl"
          />
        </div>

        <button
          type="submit"
          disabled={submitting || schedules.length === 0}
          className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
        >
          <CalendarClock className="w-4 h-4" />
          {submitting ? 'Memproses Booking...' : 'Konfirmasi & Mulai Konsultasi'}
        </button>
      </form>
    </div>
  );
}
