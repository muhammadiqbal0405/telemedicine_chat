import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { schedulesApi, doctorsApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Badge from '../../components/Badge';
import Modal from '../../components/Modal';

export default function ScheduleManagementPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [schedules, setSchedules] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    doctorId: '',
    scheduleDate: new Date().toISOString().split('T')[0],
    startTime: '09:00',
    endTime: '09:30',
    notes: '',
  });

  const loadData = useCallback(async () => {
    try {
      const [sRes, dRes] = await Promise.all([
        schedulesApi.list(),
        user.role === 'admin' ? doctorsApi.list() : Promise.resolve({ data: [] }),
      ]);
      setSchedules(sRes.data || []);
      const docList = dRes.data || [];
      setDoctors(docList);
      if (user.role === 'admin' && docList.length > 0) {
        setForm((prev) => ({ ...prev, doctorId: prev.doctorId || docList[0].id }));
      }
    } catch {
      addToast('Gagal memuat jadwal praktik.', 'error');
    }
  }, [user.role, addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form };
      if (user.role === 'doctor') delete payload.doctorId;
      await schedulesApi.create(payload);
      addToast('Slot jadwal berhasil dibuat.', 'success');
      setModalOpen(false);
      loadData();
    } catch (err) {
      addToast(err.response?.data?.message || 'Gagal membuat jadwal.', 'error');
    }
  };

  const toggleAvailability = async (s) => {
    try {
      await schedulesApi.update(s.id, { isAvailable: !s.isAvailable });
      addToast('Ketersediaan jadwal diperbarui.', 'success');
      loadData();
    } catch (err) {
      addToast(err.response?.data?.message || 'Gagal memperbarui jadwal.', 'error');
    }
  };

  const handleDelete = async (s) => {
    try {
      await schedulesApi.remove(s.id);
      addToast('Jadwal dihapus.', 'success');
      loadData();
    } catch (err) {
      addToast(err.response?.data?.message || 'Tidak dapat menghapus jadwal.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172554]">Manajemen Jadwal Konsultasi</h2>
          <p className="text-sm text-slate-500">Kelola ketersediaan slot waktu dokter secara real-time.</p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-blue-700"
        >
          <Plus className="w-4 h-4" /> Tambah Slot Jadwal
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3">Dokter</th>
              <th className="px-4 py-3">Tanggal</th>
              <th className="px-4 py-3">Jam</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Catatan</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {schedules.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-medium text-[#1E293B]">
                  {s.doctor?.name}
                  <div className="text-xs text-slate-400">{s.doctor?.specialization}</div>
                </td>
                <td className="px-4 py-3">{new Date(s.scheduleDate).toLocaleDateString('id-ID')}</td>
                <td className="px-4 py-3 font-mono text-xs">{s.startTime} - {s.endTime}</td>
                <td className="px-4 py-3">
                  {s.isBooked ? (
                    <Badge variant="navy">Sudah Dipesan</Badge>
                  ) : s.isAvailable ? (
                    <Badge variant="green">Tersedia</Badge>
                  ) : (
                    <Badge variant="amber">Nonaktif</Badge>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-slate-500">{s.notes || '-'}</td>
                <td className="px-4 py-3 text-right space-x-2">
                  {!s.isBooked && (
                    <>
                      <button
                        onClick={() => toggleAvailability(s)}
                        className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 hover:bg-slate-100"
                      >
                        {s.isAvailable ? 'Tutup Slot' : 'Buka Slot'}
                      </button>
                      <button
                        onClick={() => handleDelete(s)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border border-red-200 text-[#DC2626] hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
            {schedules.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">Belum ada jadwal tersedia.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Tambah Slot Jadwal Praktik">
        <form onSubmit={handleCreate} className="space-y-4">
          {user.role === 'admin' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Dokter *</label>
              <select
                required
                value={form.doctorId}
                onChange={(e) => setForm({ ...form, doctorId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.specialization})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tanggal *</label>
            <input
              type="date"
              required
              value={form.scheduleDate}
              onChange={(e) => setForm({ ...form, scheduleDate: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Jam Mulai *</label>
              <input
                type="time"
                required
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Jam Selesai *</label>
              <input
                type="time"
                required
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Catatan</label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm rounded-lg border border-slate-300">
              Batal
            </button>
            <button type="submit" className="px-4 py-2 text-sm rounded-lg bg-[#2563EB] text-white font-medium hover:bg-blue-700">
              Simpan Jadwal
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
