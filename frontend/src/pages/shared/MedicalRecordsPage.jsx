import React, { useEffect, useState, useCallback } from 'react';
import { FileHeart, Edit2 } from 'lucide-react';
import { medicalRecordsApi, consultationsApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ModeBadge } from '../../components/Badge';
import Modal from '../../components/Modal';

export default function MedicalRecordsPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [records, setRecords] = useState([]);
  const [consultations, setConsultations] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedConsultationId, setSelectedConsultationId] = useState('');
  const [form, setForm] = useState({
    subjective: '',
    objective: '',
    diagnosis: '',
    assessment: '',
    plan: '',
    notes: '',
  });

  const loadData = useCallback(async () => {
    try {
      const [rRes, cRes] = await Promise.all([
        medicalRecordsApi.list(),
        user.role === 'doctor' ? consultationsApi.list() : Promise.resolve({ data: [] }),
      ]);
      setRecords(rRes.data || []);
      setConsultations(cRes.data || []);
    } catch {
      addToast('Gagal memuat rekam medis.', 'error');
    }
  }, [user.role, addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openEditor = (rec = null, consultationId = '') => {
    setSelectedConsultationId(rec?.consultationId || consultationId);
    setForm({
      subjective: rec?.subjective || '',
      objective: rec?.objective || '',
      diagnosis: rec?.diagnosis || '',
      assessment: rec?.assessment || '',
      plan: rec?.plan || '',
      notes: rec?.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await medicalRecordsApi.upsertByConsultation(selectedConsultationId, form);
      addToast('Rekam medis disimpan.', 'success');
      setModalOpen(false);
      loadData();
    } catch (err) {
      addToast(err.response?.data?.message || 'Gagal menyimpan rekam medis.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172554]">Rekam Medis Konsultasi</h2>
          <p className="text-sm text-slate-500">
            Catatan SOAP klinis fiktif hasil konsultasi telemedis (tanpa resep elektronik).
          </p>
        </div>
        {user.role === 'doctor' && consultations.length > 0 && (
          <button
            onClick={() => openEditor(null, consultations[0].id)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-blue-700"
          >
            <FileHeart className="w-4 h-4" /> Input Rekam Medis
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {records.map((rec) => (
          <div key={rec.id} className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold text-[#172554]">
                  {user.role === 'doctor' ? rec.patient?.name : rec.doctor?.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {new Date(rec.updatedAt).toLocaleString('id-ID')}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {rec.consultation?.chatMode && <ModeBadge mode={rec.consultation.chatMode} />}
                {user.role === 'doctor' && (
                  <button
                    onClick={() => openEditor(rec)}
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
                    title="Ubah rekam medis"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-slate-600" />
                  </button>
                )}
              </div>
            </div>

            <div className="text-xs space-y-1.5 border-t border-slate-100 pt-3">
              <p><strong className="text-[#172554]">Diagnosis:</strong> {rec.diagnosis}</p>
              {rec.subjective && <p><strong className="text-slate-600">Subjektif (S):</strong> {rec.subjective}</p>}
              {rec.objective && <p><strong className="text-slate-600">Objektif (O):</strong> {rec.objective}</p>}
              {rec.assessment && <p><strong className="text-slate-600">Asesmen (A):</strong> {rec.assessment}</p>}
              {rec.plan && <p><strong className="text-slate-600">Rencana (P):</strong> {rec.plan}</p>}
              {rec.notes && <p><strong className="text-slate-600">Catatan:</strong> {rec.notes}</p>}
            </div>
          </div>
        ))}
        {records.length === 0 && (
          <div className="col-span-full bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-400">
            Belum ada catatan rekam medis.
          </div>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Formulir Rekam Medis (SOAP)" maxWidth="max-w-2xl">
        <form onSubmit={handleSave} className="space-y-3.5">
          {user.role === 'doctor' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Konsultasi *</label>
              <select
                required
                value={selectedConsultationId}
                onChange={(e) => setSelectedConsultationId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {consultations.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.patient?.name} — {new Date(c.scheduledAt).toLocaleDateString('id-ID')} ({c.chatMode})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Diagnosis *</label>
            <input
              type="text"
              required
              value={form.diagnosis}
              onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Subjektif (S)</label>
              <textarea
                rows={3}
                value={form.subjective}
                onChange={(e) => setForm({ ...form, subjective: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Objektif (O)</label>
              <textarea
                rows={3}
                value={form.objective}
                onChange={(e) => setForm({ ...form, objective: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Asesmen (A)</label>
            <textarea
              rows={2}
              value={form.assessment}
              onChange={(e) => setForm({ ...form, assessment: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Rencana Edukasi (P)</label>
            <textarea
              rows={2}
              value={form.plan}
              onChange={(e) => setForm({ ...form, plan: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm rounded-lg border border-slate-300">
              Batal
            </button>
            <button type="submit" className="px-4 py-2 text-sm rounded-lg bg-[#2563EB] text-white font-medium hover:bg-blue-700">
              Simpan
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
