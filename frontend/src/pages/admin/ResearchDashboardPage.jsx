import React, { useEffect, useState, useCallback } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Timer,
  MessageSquareText,
  Download,
  Eye,
  Filter,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LineChart,
  Line,
} from 'recharts';
import { experimentsApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import StatCard from '../../components/StatCard';
import Badge, { ModeBadge, StatusBadge } from '../../components/Badge';
import Modal from '../../components/Modal';

export default function ResearchDashboardPage() {
  const { addToast } = useToast();
  const [metricsData, setMetricsData] = useState(null);
  const [recentLogs, setRecentLogs] = useState([]);
  const [filters, setFilters] = useState({
    chatMode: '',
    disruptionType: '',
    startDate: '',
    endDate: '',
    includeDemo: true,
  });
  const [detailModal, setDetailModal] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadResearchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        chatMode: filters.chatMode || undefined,
        disruptionType: filters.disruptionType || undefined,
        startDate: filters.startDate || undefined,
        endDate: filters.endDate || undefined,
        includeDemo: filters.includeDemo ? 'true' : 'false',
      };
      const [mRes, lRes] = await Promise.all([
        experimentsApi.metrics(params),
        experimentsApi.logs({ ...params, limit: 20 }),
      ]);
      setMetricsData(mRes.data);
      setRecentLogs(lRes.data || []);
    } catch {
      addToast('Gagal memuat data metrik penelitian.', 'error');
    } finally {
      setLoading(false);
    }
  }, [filters, addToast]);

  useEffect(() => {
    loadResearchData();
  }, [loadResearchData]);

  const handleExportJson = async (expId) => {
    try {
      const res = await experimentsApi.exportJson(expId);
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `experiment-${expId}.json`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      addToast('Gagal mengekspor JSON eksperimen.', 'error');
    }
  };

  const openExperimentDetail = async (expId) => {
    try {
      const res = await experimentsApi.detail(expId);
      setDetailModal(res.data);
    } catch {
      addToast('Gagal memuat detail eksperimen.', 'error');
    }
  };

  const overall = metricsData?.overall || {};
  const hybridSummary = metricsData?.byMode?.hybrid || {};
  const wsSummary = metricsData?.byMode?.websocket_only || {};
  const experiments = metricsData?.experiments || [];

  const modeComparisonChartData = [
    {
      metric: 'Konsistensi (%)',
      Hybrid: hybridSummary.avgConsistencyPercent ?? 0,
      'WebSocket Only': wsSummary.avgConsistencyPercent ?? 0,
    },
    {
      metric: 'Pesan Identik',
      Hybrid: hybridSummary.totalIdenticalMessages ?? 0,
      'WebSocket Only': wsSummary.totalIdenticalMessages ?? 0,
    },
    {
      metric: 'Pesan Hilang',
      Hybrid: hybridSummary.totalLostMessages ?? 0,
      'WebSocket Only': wsSummary.totalLostMessages ?? 0,
    },
    {
      metric: 'Pelanggaran Urutan',
      Hybrid: hybridSummary.totalSequenceViolations ?? 0,
      'WebSocket Only': wsSummary.totalSequenceViolations ?? 0,
    },
  ];

  const perExperimentChartData = experiments.slice(0, 12).map((e) => ({
    name: e.isDemo ? `[DEMO] ${e.name.slice(0, 14)}` : e.name.slice(0, 18),
    consistency: e.metrics.consistencyPercent,
    recoveryTimeMs: e.metrics.recoveryTimeMs ?? 0,
    outOfOrder: e.metrics.sequenceViolations.outOfOrder,
    duplicate: e.metrics.sequenceViolations.duplicate,
    missingSequence: e.metrics.sequenceViolations.missingSequence,
    lateDelivery: e.metrics.sequenceViolations.lateDelivery,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172554]">Research Metrics Dashboard</h2>
          <p className="text-sm text-slate-500">
            Evaluasi komparatif Hybrid Client-Server & WebSocket vs WebSocket Only dari database & log aktual.
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
          <Filter className="w-4 h-4" /> Filter:
        </div>
        <select
          value={filters.chatMode}
          onChange={(e) => setFilters({ ...filters, chatMode: e.target.value })}
          className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="">Semua Mode</option>
          <option value="hybrid">Hybrid</option>
          <option value="websocket_only">WebSocket Only</option>
        </select>

        <select
          value={filters.disruptionType}
          onChange={(e) => setFilters({ ...filters, disruptionType: e.target.value })}
          className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="">Semua Gangguan</option>
          <option value="none">Tanpa Gangguan</option>
          <option value="client_offline">Client Offline</option>
          <option value="ws_disconnect">WebSocket Disconnect</option>
          <option value="server_restart">Server Restart</option>
          <option value="repeated_disconnect">Repeated Disconnect</option>
        </select>

        <input
          type="date"
          value={filters.startDate}
          onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
          className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
          aria-label="Tanggal mulai"
        />
        <input
          type="date"
          value={filters.endDate}
          onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
          className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
          aria-label="Tanggal selesai"
        />

        <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 ml-auto cursor-pointer">
          <input
            type="checkbox"
            checked={filters.includeDemo}
            onChange={(e) => setFilters({ ...filters, includeDemo: e.target.checked })}
          />
          Tampilkan Data DEMO
        </label>
      </div>

      {/* 4 Primary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Message Consistency (K)"
          value={`${overall.avgConsistencyPercent ?? 0}%`}
          subtitle={`Hybrid: ${hybridSummary.avgConsistencyPercent ?? 0}% | WS-Only: ${wsSummary.avgConsistencyPercent ?? 0}%`}
          icon={CheckCircle2}
          accent="green"
        />
        <StatCard
          title="Sequence Violations"
          value={overall.totalSequenceViolations ?? 0}
          subtitle={`Out-of-order: ${overall.outOfOrderTotal ?? 0} | Missing: ${overall.missingSequenceTotal ?? 0}`}
          icon={AlertTriangle}
          accent="amber"
        />
        <StatCard
          title="Avg Recovery Time"
          value={overall.avgRecoveryTimeMs !== null && overall.avgRecoveryTimeMs !== undefined ? `${overall.avgRecoveryTimeMs} ms` : 'N/A'}
          subtitle={`Hybrid avg: ${hybridSummary.avgRecoveryTimeMs ?? 'N/A'} ms`}
          icon={Timer}
          accent="blue"
        />
        <StatCard
          title="Total Unique Messages"
          value={overall.totalUniqueMessages ?? 0}
          subtitle={`Identik: ${overall.totalIdenticalMessages ?? 0} | Hilang: ${overall.totalLostMessages ?? 0}`}
          icon={MessageSquareText}
          accent="navy"
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-[#172554] mb-4">
            Perbandingan Hybrid vs WebSocket Only
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={modeComparisonChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Hybrid" fill="#2563EB" radius={[6, 6, 0, 0]} />
                <Bar dataKey="WebSocket Only" fill="#F59E0B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-[#172554] mb-4">
            Grafik Konsistensi per Eksperimen (%)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={perExperimentChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="consistency" name="Konsistensi (%)" stroke="#16A34A" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-[#172554] mb-4">
            Grafik Waktu Pemulihan / Recovery Time (ms)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={perExperimentChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="recoveryTimeMs" name="Recovery Time (ms)" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-[#172554] mb-4">
            Pelanggaran Urutan & Late Delivery
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={perExperimentChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="outOfOrder" name="Out-of-Order" fill="#DC2626" />
                <Bar dataKey="duplicate" name="Duplicate" fill="#F59E0B" />
                <Bar dataKey="missingSequence" name="Missing Seq" fill="#172554" />
                <Bar dataKey="lateDelivery" name="Late Delivery (Sync)" fill="#2563EB" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Experiment History Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#172554]">Riwayat Eksperimen</h3>
          {loading && <span className="text-xs text-slate-400">Memperbarui...</span>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Eksperimen</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3">Gangguan</th>
                <th className="px-4 py-3">Konsistensi</th>
                <th className="px-4 py-3">Recovery</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {experiments.map((exp) => (
                <tr key={exp.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-[#1E293B]">{exp.name}</span>
                      {exp.isDemo && <Badge variant="amber">DEMO</Badge>}
                    </div>
                    <div className="text-xs text-slate-400">{exp.scenarioType}</div>
                  </td>
                  <td className="px-4 py-3"><ModeBadge mode={exp.chatMode} /></td>
                  <td className="px-4 py-3 text-xs text-slate-600">{exp.disruptionType || 'none'}</td>
                  <td className="px-4 py-3 font-semibold text-[#16A34A]">
                    {exp.metrics.consistencyPercent}% ({exp.metrics.identicalMessagesCount}/{exp.metrics.totalUniqueMessagesSent})
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {exp.metrics.recoveryTimeMs !== null ? `${exp.metrics.recoveryTimeMs} ms` : '-'}
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={exp.status} /></td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      onClick={() => openExperimentDetail(exp.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border border-slate-200 hover:bg-slate-100"
                    >
                      <Eye className="w-3.5 h-3.5" /> Detail
                    </button>
                    <button
                      onClick={() => handleExportJson(exp.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border border-blue-200 text-[#2563EB] hover:bg-blue-50"
                    >
                      <Download className="w-3.5 h-3.5" /> JSON
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent JSON Logs Preview */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-[#172554] mb-3">Log JSON Terbaru</h3>
        <div className="bg-slate-900 text-slate-100 rounded-xl p-4 font-mono text-xs overflow-x-auto max-h-72 space-y-2 scrollbar-thin">
          {recentLogs.map((log) => (
            <div key={log.id} className="border-b border-slate-800 pb-2">
              {JSON.stringify({
                experiment_id: log.experimentId,
                conversation_id: log.conversationId,
                message_id: log.messageId,
                sequence_number: log.sequenceNumber,
                event_type: log.eventType,
                chat_mode: log.chatMode,
                event_timestamp: log.eventTimestamp,
                metadata: log.metadata,
              })}
            </div>
          ))}
          {recentLogs.length === 0 && <p className="text-slate-400">Belum ada log penelitian.</p>}
        </div>
      </div>

      {/* Experiment Detail Modal */}
      <Modal
        open={Boolean(detailModal)}
        onClose={() => setDetailModal(null)}
        title={detailModal ? `Detail Eksperimen: ${detailModal.name}` : ''}
        maxWidth="max-w-3xl"
      >
        {detailModal && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <ModeBadge mode={detailModal.chatMode} />
              <StatusBadge status={detailModal.status} />
              {detailModal.isDemo && <Badge variant="amber">DATA DEMO (NON-PENELITIAN)</Badge>}
            </div>
            <p className="text-slate-600">{detailModal.description || 'Tidak ada deskripsi.'}</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div>
                <p className="text-slate-400">Konsistensi</p>
                <p className="font-bold text-sm text-[#16A34A]">{detailModal.metrics?.consistencyPercent}%</p>
              </div>
              <div>
                <p className="text-slate-400">Pesan Unik</p>
                <p className="font-bold text-sm">{detailModal.metrics?.totalUniqueMessagesSent}</p>
              </div>
              <div>
                <p className="text-slate-400">Pesan Hilang</p>
                <p className="font-bold text-sm text-[#DC2626]">{detailModal.metrics?.lostMessagesCount}</p>
              </div>
              <div>
                <p className="text-slate-400">Recovery Time</p>
                <p className="font-bold text-sm">{detailModal.metrics?.recoveryTimeMs ?? 'N/A'} ms</p>
              </div>
            </div>
            <div>
              <p className="font-semibold text-[#172554] mb-1.5">Log Event ({detailModal.logs?.length || 0})</p>
              <div className="bg-slate-900 text-slate-100 rounded-xl p-3 font-mono text-[11px] max-h-64 overflow-y-auto space-y-1.5">
                {(detailModal.logs || []).map((l) => (
                  <div key={l.id}>
                    [{new Date(l.eventTimestamp).toISOString()}] <strong>{l.eventType}</strong> seq={l.sequenceNumber ?? '-'} msg={l.messageId || '-'}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
