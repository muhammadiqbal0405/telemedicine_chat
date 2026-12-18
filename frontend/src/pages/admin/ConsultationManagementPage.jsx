import React, { useEffect, useState, useCallback } from 'react';
import { Plus } from 'lucide-react';
import { consultationsApi, usersApi, experimentsApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { ModeBadge, StatusBadge } from '../../components/Badge';
import Modal from '../../components/Modal';

export default function ConsultationManagementPage() {
  const { addToast } = useToast();
  const [consultations, setConsultations] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [experiments, setExperiments] = useState([]);
  const [modeFilter, setModeFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    doctorId: '',
    patientId: '',
    chatMode: 'hybrid',
    experimentId: '',
    chiefComplaint: '',
  });

  const loadData = useCallback(async () => {
    try {
      const [cRes, dRes, pRes, eRes] = await Promise.all([
        consultationsApi.list({ chatMode: modeFilter || undefined }),
        usersApi.list({ role: 'doctor' }),
        usersApi.list({ role: 'patient' }),
        experimentsApi.list(),
      ]);
      setConsultations(cRes.data || []);
      const docList = dRes.data || [];
      const patList = pRes.data || [];
      setDoctors(docList);
      setPatients(patList);
      setExperiments(eRes.data || []);
      setForm((prev) => ({
        ...prev,
        doctorId: prev.doctorId || docList[0]?.id || '',
        patientId: prev.patientId || patList[0]?.id || '',
      }));
    } catch {
      addToast('Gagal memuat daftar konsultasi.', 'error');
    }
  }, [modeFilter, addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateDirect = async (e) => {
    e.preventDefault();
    try {
      await consultationsApi.createDirect({
        ...form,
        experimentId: form.experimentId || null,
      });
      addToast('Konsultasi penelitian berhasil dibuat.', 'success');
      setModalOpen(false);
      loadData();
    } catch (err) {
      addToast(err.response?.data?.message || 'Gagal membuat konsultasi.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172554]">Manajemen Konsultasi</h2>
          <p className="text-sm text-slate-500">Pantau seluruh sesi konsultasi 1 dokter - 1 pasien dan mode komunikasinya.</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
          >
            <option value="">Semua Mode</option>
            <option value="hybrid">Hybrid</option>
            <option value="websocket_only">WebSocket Only</option>
          </select>
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" /> Buat Sesi Uji
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3">Dokter</th>
              <th className="px-4 py-3">Pasien</th>
              <th className="px-4 py-3">Mode (Locked)</th>
              <th className="px-4 py-3">Eksperimen</th>
              <th className="px-4 py-3">Sequence</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {consultations.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-medium">{c.doctor?.name}</td>
                <td className="px-4 py-3">{c.patient?.name}</td>
                <td className="px-4 py-3"><ModeBadge mode={c.chatMode} /></td>
                <td className="px-4 py-3 text-xs text-slate-500">{c.experiment?.name || '-'}</td>
                <td className="px-4 py-3 font-mono text-xs">{c.conversation?.lastSequence ?? 0} pesan</td>
                <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Buat Sesi Konsultasi Penelitian">
        <form onSubmit={handleCreateDirect} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Dokter *</label>
            <select
              required
              value={form.doctorId}
              onChange={(e) => setForm({ ...form, doctorId: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Pasien *</label>
            <select
              required
              value={form.patientId}
              onChange={(e) => setForm({ ...form, patientId: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Mode Komunikasi *</label>
              <select
                value={form.chatMode}
                onChange={(e) => setForm({ ...form, chatMode: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="hybrid">Hybrid (REST + WS)</option>
                <option value="websocket_only">WebSocket Only</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Tautkan Eksperimen</label>
              <select
                value={form.experimentId}
                onChange={(e) => setForm({ ...form, experimentId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">-- Opsional --</option>
                {experiments.map((ex) => (
                  <option key={ex.id} value={ex.id}>{ex.name} ({ex.chatMode})</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Keluhan / Catatan Sesi</label>
            <input
              type="text"
              value={form.chiefComplaint}
              onChange={(e) => setForm({ ...form, chiefComplaint: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm rounded-lg border border-slate-300">
              Batal
            </button>
            <button type="submit" className="px-4 py-2 text-sm rounded-lg bg-[#2563EB] text-white font-medium hover:bg-blue-700">
              Buat Sesi
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
