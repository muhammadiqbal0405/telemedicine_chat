import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Play, CheckCircle, AlertOctagon, Download } from 'lucide-react';
import { experimentsApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Badge, { ModeBadge, StatusBadge } from '../../components/Badge';
import Modal from '../../components/Modal';

export default function ExperimentManagementPage() {
  const { addToast } = useToast();
  const [experiments, setExperiments] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    description: '',
    chatMode: 'hybrid',
    scenarioType: 'client_offline_recovery',
    disruptionType: 'client_offline',
    isDemo: false,
  });

  const loadExperiments = useCallback(async () => {
    try {
      const res = await experimentsApi.list();
      setExperiments(res.data || []);
    } catch {
      addToast('Gagal memuat daftar eksperimen.', 'error');
    }
  }, [addToast]);

  useEffect(() => {
    loadExperiments();
  }, [loadExperiments]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await experimentsApi.create(form);
      addToast('Eksperimen penelitian berhasil dibuat.', 'success');
      setModalOpen(false);
      setForm({
        name: '',
        description: '',
        chatMode: 'hybrid',
        scenarioType: 'client_offline_recovery',
        disruptionType: 'client_offline',
        isDemo: false,
      });
      loadExperiments();
    } catch (err) {
      addToast(err.response?.data?.message || 'Gagal membuat eksperimen.', 'error');
    }
  };

  const handleAction = async (id, action) => {
    try {
      if (action === 'start') await experimentsApi.start(id);
      if (action === 'disruption') await experimentsApi.markDisruption(id, { eventType: 'connection_disconnected' });
      if (action === 'complete') await experimentsApi.complete(id, 'completed');
      addToast(`Aksi '${action}' berhasil dijalankan.`, 'success');
      loadExperiments();
    } catch (err) {
      addToast(err.response?.data?.message || 'Gagal memperbarui eksperimen.', 'error');
    }
  };

  const handleExport = async (id) => {
    const res = await experimentsApi.exportJson(id);
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `experiment-${id}.json`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172554]">Manajemen Eksperimen Penelitian</h2>
          <p className="text-sm text-slate-500">
            Rancang, jalankan, dan audit skenario pengujian Hybrid vs WebSocket Only.
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-blue-700"
        >
          <Plus className="w-4 h-4" /> Buat Eksperimen
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3">Nama Eksperimen</th>
              <th className="px-4 py-3">Mode</th>
              <th className="px-4 py-3">Skenario & Gangguan</th>
              <th className="px-4 py-3">Metrik Ringkas</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Kontrol</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {experiments.map((exp) => (
              <tr key={exp.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{exp.name}</span>
                    {exp.isDemo && <Badge variant="amber">DEMO</Badge>}
                  </div>
                  <div className="text-xs text-slate-400 font-mono">{exp.id}</div>
                </td>
                <td className="px-4 py-3"><ModeBadge mode={exp.chatMode} /></td>
                <td className="px-4 py-3 text-xs">
                  <div className="font-medium text-slate-700">{exp.scenarioType}</div>
                  <div className="text-slate-400">Gangguan: {exp.disruptionType || 'none'}</div>
                </td>
                <td className="px-4 py-3 text-xs">
                  <div>K = <strong>{exp.metrics.consistencyPercent}%</strong></div>
                  <div className="text-slate-500">
                    Pesan: {exp.metrics.totalUniqueMessagesSent} | Recovery: {exp.metrics.recoveryTimeMs ?? '-'} ms
                  </div>
                </td>
                <td className="px-4 py-3"><StatusBadge status={exp.status} /></td>
                <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                  {exp.status === 'planned' && (
                    <button
                      onClick={() => handleAction(exp.id, 'start')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg bg-[#2563EB] text-white"
                    >
                      <Play className="w-3 h-3" /> Mulai
                    </button>
                  )}
                  {exp.status === 'running' && (
                    <>
                      <button
                        onClick={() => handleAction(exp.id, 'disruption')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border border-amber-300 text-[#F59E0B]"
                      >
                        <AlertOctagon className="w-3 h-3" /> Tandai Gangguan
                      </button>
                      <button
                        onClick={() => handleAction(exp.id, 'complete')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg bg-[#16A34A] text-white"
                      >
                        <CheckCircle className="w-3 h-3" /> Selesai
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => handleExport(exp.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border border-slate-200 hover:bg-slate-100"
                  >
                    <Download className="w-3 h-3" /> JSON
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Buat Eksperimen Baru">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nama Eksperimen *</label>
            <input
              type="text"
              required
              placeholder="Contoh: Uji Skenario 4 - Hybrid Offline 5 Detik"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Mode Komunikasi *</label>
              <select
                value={form.chatMode}
                onChange={(e) => setForm({ ...form, chatMode: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="hybrid">Hybrid</option>
                <option value="websocket_only">WebSocket Only</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Jenis Skenario</label>
              <select
                value={form.scenarioType}
                onChange={(e) => setForm({ ...form, scenarioType: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="two_way_alternating">Two-way alternating</option>
                <option value="rapid_consecutive">Rapid consecutive</option>
                <option value="two_devices">One account on two devices</option>
                <option value="client_offline_recovery">Client offline recovery</option>
                <option value="websocket_disconnect">WebSocket disconnect</option>
                <option value="server_restart">Server restart</option>
                <option value="repeated_failures">Repeated connection failures</option>
                <option value="manual_consultation">Manual consultation</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Jenis Gangguan</label>
            <select
              value={form.disruptionType}
              onChange={(e) => setForm({ ...form, disruptionType: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="none">None</option>
              <option value="client_offline">Client Offline</option>
              <option value="ws_disconnect">WebSocket Disconnect</option>
              <option value="server_restart">Server Restart</option>
              <option value="repeated_disconnect">Repeated Disconnect</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Deskripsi</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={form.isDemo}
              onChange={(e) => setForm({ ...form, isDemo: e.target.checked })}
            />
            Tandai sebagai data DEMO (bukan hasil penelitian utama)
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm rounded-lg border border-slate-300">
              Batal
            </button>
            <button type="submit" className="px-4 py-2 text-sm rounded-lg bg-[#2563EB] text-white font-medium hover:bg-blue-700">
              Simpan Eksperimen
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
