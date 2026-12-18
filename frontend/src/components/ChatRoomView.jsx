import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Wifi,
  WifiOff,
  RefreshCw,
  Check,
  CheckCheck,
  Clock,
  FileText,
  Power,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTelemedChat } from '../hooks/useTelemedChat';
import { medicalRecordsApi, consultationsApi } from '../services/api';
import { ModeBadge, StatusBadge } from './Badge';
import Modal from './Modal';

export default function ChatRoomView({ conversationId }) {
  const { user } = useAuth();
  const { addToast } = useToast();
  const {
    conversation,
    messages,
    connectionStatus,
    simulatedOffline,
    recoveryStats,
    deviceId,
    loading,
    error,
    sendMessage,
    toggleSimulatedOffline,
  } = useTelemedChat(conversationId, user);

  const [inputText, setInputText] = useState('');
  const [recordModalOpen, setRecordModalOpen] = useState(false);
  const [recordForm, setRecordForm] = useState({
    subjective: '',
    objective: '',
    diagnosis: '',
    assessment: '',
    plan: '',
    notes: '',
  });
  const [savingRecord, setSavingRecord] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = (e) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    sendMessage(inputText);
    setInputText('');
  };

  const openMedicalRecordModal = async () => {
    if (!conversation?.consultationId) return;
    try {
      const res = await medicalRecordsApi.getByConsultation(conversation.consultationId);
      if (res.data) {
        setRecordForm({
          subjective: res.data.subjective || '',
          objective: res.data.objective || '',
          diagnosis: res.data.diagnosis || '',
          assessment: res.data.assessment || '',
          plan: res.data.plan || '',
          notes: res.data.notes || '',
        });
      }
    } catch {
      setRecordForm({
        subjective: conversation.consultation?.chiefComplaint || '',
        objective: '',
        diagnosis: '',
        assessment: '',
        plan: '',
        notes: '',
      });
    }
    setRecordModalOpen(true);
  };

  const handleSaveRecord = async (e) => {
    e.preventDefault();
    if (!recordForm.diagnosis.trim()) {
      addToast('Diagnosis wajib diisi.', 'warning');
      return;
    }
    setSavingRecord(true);
    try {
      await medicalRecordsApi.upsertByConsultation(conversation.consultationId, recordForm);
      addToast('Rekam medis berhasil disimpan.', 'success');
      setRecordModalOpen(false);
    } catch (err) {
      addToast(err.response?.data?.message || 'Gagal menyimpan rekam medis.', 'error');
    } finally {
      setSavingRecord(false);
    }
  };

  const handleCompleteConsultation = async () => {
    if (!conversation?.consultationId) return;
    try {
      await consultationsApi.updateStatus(conversation.consultationId, 'completed');
      addToast('Konsultasi ditandai selesai.', 'success');
    } catch (err) {
      addToast(err.response?.data?.message || 'Gagal menyelesaikan konsultasi.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
        Memuat ruang konsultasi real-time...
      </div>
    );
  }

  if (error && !conversation) {
    return (
      <div className="bg-white rounded-xl border border-red-200 p-6 text-[#DC2626] flex items-center gap-3">
        <AlertTriangle className="w-5 h-5 shrink-0" />
        <span>{error}</span>
      </div>
    );
  }

  if (!conversation) return null;

  const counterpart = user.id === conversation.doctorId ? conversation.patient : conversation.doctor;

  const statusIndicator = {
    connected: {
      label: 'Terhubung (Online)',
      color: 'text-[#16A34A] bg-emerald-50 border-emerald-200',
      icon: Wifi,
    },
    recovering: {
      label: 'Memulihkan Pesan (REST Sync)...',
      color: 'text-[#2563EB] bg-blue-50 border-blue-200',
      icon: RefreshCw,
    },
    connecting: {
      label: 'Menyambungkan...',
      color: 'text-[#F59E0B] bg-amber-50 border-amber-200',
      icon: RefreshCw,
    },
    disconnected: {
      label: 'Terputus (Offline)',
      color: 'text-[#DC2626] bg-red-50 border-red-200',
      icon: WifiOff,
    },
  }[connectionStatus] || {
    label: connectionStatus,
    color: 'text-slate-600 bg-slate-100 border-slate-200',
    icon: Wifi,
  };

  const StatusIcon = statusIndicator.icon;

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col h-[calc(100vh-11rem)] min-h-[540px]">
      {/* Chat Header */}
      <div className="px-4 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 rounded-t-xl">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-[#172554] truncate">
              {counterpart?.name || 'Konsultasi Telemedis'}
            </h2>
            <ModeBadge mode={conversation.chatMode} />
            <StatusBadge status={conversation.consultation?.status || 'active'} />
          </div>
          <p className="text-xs text-slate-500 mt-0.5 truncate">
            {counterpart?.specialization ? `${counterpart.specialization} • ` : ''}
            Device ID: <span className="font-mono text-slate-700">{deviceId}</span>
            {recoveryStats.lastSyncAt && conversation.chatMode === 'hybrid' && (
              <span className="ml-2 text-[#2563EB]">
                • Sync terakhir: {recoveryStats.lastRecoveredCount} pesan dipulihkan
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${statusIndicator.color}`}
          >
            <StatusIcon className={`w-3.5 h-3.5 ${connectionStatus === 'recovering' || connectionStatus === 'connecting' ? 'animate-spin' : ''}`} />
            {statusIndicator.label}
          </span>

          <button
            type="button"
            onClick={toggleSimulatedOffline}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
              simulatedOffline
                ? 'bg-[#16A34A] text-white border-[#16A34A] hover:bg-emerald-700'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
            title="Uji gangguan jaringan: putuskan atau sambungkan kembali Socket.IO"
          >
            <Power className="w-3.5 h-3.5" />
            {simulatedOffline ? 'Reconnect Socket' : 'Simulasi Offline'}
          </button>

          <button
            type="button"
            onClick={openMedicalRecordModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-300 text-slate-700 hover:bg-slate-100"
          >
            <FileText className="w-3.5 h-3.5" />
            Rekam Medis
          </button>

          {user.role === 'doctor' && conversation.consultation?.status === 'active' && (
            <button
              type="button"
              onClick={handleCompleteConsultation}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#172554] text-white hover:bg-blue-950"
            >
              Selesaikan Sesi
            </button>
          )}
        </div>
      </div>

      {/* Mode Info Banner */}
      {conversation.consultation?.chiefComplaint && (
        <div className="px-4 py-2 bg-blue-50/60 border-b border-blue-100 text-xs text-slate-700 flex items-center justify-between gap-2">
          <span>
            <strong className="text-[#172554]">Keluhan Utama:</strong> {conversation.consultation.chiefComplaint}
          </span>
          <span className="text-slate-500 hidden sm:inline">
            {conversation.chatMode === 'hybrid'
              ? 'Pemulihan pesan otomatis aktif saat reconnect (REST /sync)'
              : 'Mode pembanding: tanpa pemulihan REST API setelah reconnect'}
          </span>
        </div>
      )}

      {/* Messages List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F8FAFC] scrollbar-thin">
        {messages.length === 0 ? (
          <div className="text-center py-12 text-slate-400 text-sm">
            Belum ada pesan pada sesi konsultasi ini. Mulai percakapan di bawah.
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.sender_id === user.id;
            const sentTime = msg.client_sent_at
              ? new Date(msg.client_sent_at).toLocaleTimeString('id-ID', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })
              : '-';

            return (
              <div
                key={msg.client_message_id}
                className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] sm:max-w-[68%] rounded-2xl px-4 py-2.5 shadow-xs ${
                    isMine
                      ? 'bg-[#2563EB] text-white rounded-br-sm'
                      : 'bg-white text-[#1E293B] border border-slate-200 rounded-bl-sm'
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">{msg.content}</p>
                  <div
                    className={`mt-1.5 flex items-center justify-end gap-2 text-[11px] ${
                      isMine ? 'text-blue-100' : 'text-slate-400'
                    }`}
                  >
                    <span
                      className={`font-mono px-1.5 py-0.2 rounded ${
                        isMine ? 'bg-blue-700/60 text-blue-50' : 'bg-slate-100 text-slate-600'
                      }`}
                      title={`UUID: ${msg.client_message_id}`}
                    >
                      #{msg.sequence_number > 0 ? msg.sequence_number : 'pending'}
                    </span>
                    <span>{sentTime}</span>
                    {isMine && (
                      <span className="inline-flex items-center gap-0.5" title={`Status: ${msg.delivery_status}`}>
                        {msg.delivery_status === 'sending' && <Clock className="w-3.5 h-3.5" />}
                        {msg.delivery_status === 'stored' && <Check className="w-3.5 h-3.5" />}
                        {(msg.delivery_status === 'delivered' || msg.delivery_status === 'received') && (
                          <CheckCheck className="w-3.5 h-3.5" />
                        )}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input */}
      <form onSubmit={handleSend} className="p-3 bg-white border-t border-slate-200 rounded-b-xl flex items-center gap-2.5">
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={
            simulatedOffline
              ? 'Sedang offline — pesan diantrekan dengan UUID yang sama...'
              : 'Tulis pesan konsultasi medis...'
          }
          className="flex-1 px-4 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-transparent"
        />
        <button
          type="submit"
          disabled={!inputText.trim()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Kirim</span>
        </button>
      </form>

      {/* Medical Record Modal */}
      <Modal
        open={recordModalOpen}
        onClose={() => setRecordModalOpen(false)}
        title={user.role === 'doctor' ? 'Catat / Perbarui Rekam Medis' : 'Ringkasan Rekam Medis'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveRecord} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Keluhan Subjektif (S)</label>
              <textarea
                rows={3}
                disabled={user.role !== 'doctor'}
                value={recordForm.subjective}
                onChange={(e) => setRecordForm({ ...recordForm, subjective: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Observasi Objektif (O)</label>
              <textarea
                rows={3}
                disabled={user.role !== 'doctor'}
                value={recordForm.objective}
                onChange={(e) => setRecordForm({ ...recordForm, objective: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Diagnosis *</label>
            <input
              type="text"
              required
              disabled={user.role !== 'doctor'}
              value={recordForm.diagnosis}
              onChange={(e) => setRecordForm({ ...recordForm, diagnosis: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Asesmen Klinis (A)</label>
            <textarea
              rows={2}
              disabled={user.role !== 'doctor'}
              value={recordForm.assessment}
              onChange={(e) => setRecordForm({ ...recordForm, assessment: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Rencana Tindak Lanjut & Edukasi (P)</label>
            <textarea
              rows={2}
              disabled={user.role !== 'doctor'}
              value={recordForm.plan}
              onChange={(e) => setRecordForm({ ...recordForm, plan: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Catatan Tambahan</label>
            <textarea
              rows={2}
              disabled={user.role !== 'doctor'}
              value={recordForm.notes}
              onChange={(e) => setRecordForm({ ...recordForm, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>
          {user.role === 'doctor' && (
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRecordModalOpen(false)}
                className="px-4 py-2 text-sm rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingRecord}
                className="px-4 py-2 text-sm rounded-lg bg-[#2563EB] text-white font-medium hover:bg-blue-700 disabled:opacity-50"
              >
                {savingRecord ? 'Menyimpan...' : 'Simpan Rekam Medis'}
              </button>
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
}
