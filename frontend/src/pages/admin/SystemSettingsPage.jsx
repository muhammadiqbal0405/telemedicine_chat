import React, { useEffect, useState } from 'react';
import { Server, ShieldCheck, Save } from 'lucide-react';
import { systemApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { ModeBadge } from '../../components/Badge';

export default function SystemSettingsPage() {
  const { addToast } = useToast();
  const [settings, setSettings] = useState(null);
  const [selectedMode, setSelectedMode] = useState('hybrid');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    systemApi.getSettings().then((res) => {
      setSettings(res.data);
      setSelectedMode(res.data?.defaultChatMode || 'hybrid');
    });
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await systemApi.updateSettings({ defaultChatMode: selectedMode });
      setSettings((prev) => ({ ...prev, defaultChatMode: res.data.defaultChatMode }));
      addToast(res.message, 'success');
    } catch (err) {
      addToast(err.response?.data?.message || 'Gagal menyimpan pengaturan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold text-[#172554]">System Settings & Architecture</h2>
        <p className="text-sm text-slate-500">
          Konfigurasi feature flag default untuk konsultasi baru serta verifikasi isolasi Blok 1, Blok 2, dan Blok 3.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#172554]">Default CHAT_MODE</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Menentukan mode default konsultasi baru saat tidak ditentukan secara eksplisit. Sesi yang sudah berjalan tetap terkunci pada mode awalnya.
              </p>
            </div>
            {settings && <ModeBadge mode={settings.defaultChatMode} />}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <label
              className={`p-4 rounded-xl border cursor-pointer transition ${
                selectedMode === 'hybrid' ? 'border-[#2563EB] bg-blue-50/40' : 'border-slate-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <input
                  type="radio"
                  name="chatMode"
                  value="hybrid"
                  checked={selectedMode === 'hybrid'}
                  onChange={() => setSelectedMode('hybrid')}
                />
                <span className="font-semibold text-sm text-[#172554]">MODE A — HYBRID</span>
              </div>
              <p className="text-xs text-slate-500 mt-1.5">
                Socket.IO real-time (/hybrid) + pemulihan pesan tertinggal via REST API (/messages/sync) berbasis sequence number.
              </p>
            </label>

            <label
              className={`p-4 rounded-xl border cursor-pointer transition ${
                selectedMode === 'websocket_only' ? 'border-[#F59E0B] bg-amber-50/40' : 'border-slate-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <input
                  type="radio"
                  name="chatMode"
                  value="websocket_only"
                  checked={selectedMode === 'websocket_only'}
                  onChange={() => setSelectedMode('websocket_only')}
                />
                <span className="font-semibold text-sm text-[#172554]">MODE B — WEBSOCKET ONLY</span>
              </div>
              <p className="text-xs text-slate-500 mt-1.5">
                Socket.IO (/ws-only) tanpa pemulihan riwayat REST API. Pesan selama offline tidak dipulihkan otomatis.
              </p>
            </label>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              <Save className="w-4 h-4" /> {saving ? 'Menyimpan...' : 'Terapkan Default Mode'}
            </button>
          </div>
        </form>
      </div>

      {settings?.architecture && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-3">
          <h3 className="text-sm font-semibold text-[#172554] flex items-center gap-2">
            <Server className="w-4 h-4 text-[#2563EB]" /> Komponen Arsitektur Terdaftar
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <p className="font-semibold text-[#172554]">BLOK 1</p>
              <p className="text-slate-600 mt-1">{settings.architecture.block1}</p>
            </div>
            <div className="p-3.5 rounded-lg bg-blue-50/50 border border-blue-200">
              <p className="font-semibold text-[#2563EB]">BLOK 2</p>
              <p className="text-slate-600 mt-1">{settings.architecture.block2}</p>
            </div>
            <div className="p-3.5 rounded-lg bg-amber-50/50 border border-amber-200">
              <p className="font-semibold text-[#F59E0B]">BLOK 3</p>
              <p className="text-slate-600 mt-1">{settings.architecture.block3}</p>
            </div>
          </div>
          <div className="pt-2 flex items-center justify-between text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#16A34A]" /> Dokumentasi API Interaktif:
            </span>
            <a href="/api-docs" target="_blank" rel="noreferrer" className="text-[#2563EB] font-medium hover:underline">
              Buka Swagger / OpenAPI (/api-docs)
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
