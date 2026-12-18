import React, { useEffect, useState, useCallback } from 'react';
import { RefreshCw } from 'lucide-react';
import { experimentsApi } from '../../services/api';
import { ModeBadge } from '../../components/Badge';

const EVENT_TYPES = [
  'message_sent',
  'message_server_received',
  'message_stored',
  'message_acknowledged',
  'message_delivered',
  'message_received_ack',
  'connection_disconnected',
  'connection_reconnected',
  'recovery_started',
  'recovery_message_received',
  'recovery_completed',
  'server_restarted',
];

export default function ExperimentLogsPage() {
  const [logs, setLogs] = useState([]);
  const [chatMode, setChatMode] = useState('');
  const [eventType, setEventType] = useState('');
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await experimentsApi.logs({
        chatMode: chatMode || undefined,
        eventType: eventType || undefined,
        limit: 150,
      });
      setLogs(res.data || []);
    } finally {
      setLoading(false);
    }
  }, [chatMode, eventType]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172554]">Experiment Instrumentation Logs</h2>
          <p className="text-sm text-slate-500">
            Catatan terstruktur JSON untuk setiap siklus pesan, koneksi, dan proses recovery.
          </p>
        </div>
        <button
          onClick={loadLogs}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium hover:bg-slate-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Muat Ulang
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-3">
        <select
          value={chatMode}
          onChange={(e) => setChatMode(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="">Semua Mode</option>
          <option value="hybrid">Hybrid</option>
          <option value="websocket_only">WebSocket Only</option>
        </select>

        <select
          value={eventType}
          onChange={(e) => setEventType(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="">Semua Event Type</option>
          {EVENT_TYPES.map((ev) => (
            <option key={ev} value={ev}>{ev}</option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Event Type</th>
              <th className="px-4 py-3">Mode</th>
              <th className="px-4 py-3">Seq</th>
              <th className="px-4 py-3">Message ID</th>
              <th className="px-4 py-3">Metadata (JSON)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map((log) => (
              <tr key={log.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-2.5 font-mono whitespace-nowrap text-slate-600">
                  {new Date(log.eventTimestamp).toISOString()}
                </td>
                <td className="px-4 py-2.5 font-mono font-semibold text-[#172554]">
                  {log.eventType}
                </td>
                <td className="px-4 py-2.5"><ModeBadge mode={log.chatMode} /></td>
                <td className="px-4 py-2.5 font-mono">{log.sequenceNumber ?? '-'}</td>
                <td className="px-4 py-2.5 font-mono text-slate-500">
                  {log.messageId ? `${log.messageId.slice(0, 12)}...` : '-'}
                </td>
                <td className="px-4 py-2.5 font-mono text-[11px] text-slate-600 max-w-md truncate">
                  {JSON.stringify(log.metadata || {})}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
