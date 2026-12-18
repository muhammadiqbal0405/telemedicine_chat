import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { MessageSquare } from 'lucide-react';
import { conversationsApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import ChatRoomView from '../../components/ChatRoomView';
import { ModeBadge, StatusBadge } from '../../components/Badge';

export default function ChatConsultationPage() {
  const { conversationId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);

  const baseChatPath = user.role === 'doctor' ? '/doctor/chat' : '/patient/chat';

  useEffect(() => {
    conversationsApi
      .list()
      .then((res) => {
        const list = res.data || [];
        setConversations(list);
        if (!conversationId && list.length > 0) {
          navigate(`${baseChatPath}/${list[0].id}`, { replace: true });
        }
      })
      .finally(() => setLoading(false));
  }, [conversationId, baseChatPath, navigate]);

  if (loading && conversations.length === 0) {
    return <div className="text-sm text-slate-500 py-8">Memuat daftar percakapan...</div>;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
      {/* Conversation Selector */}
      <div className="lg:col-span-1 bg-white rounded-xl border border-slate-200 shadow-sm p-3 space-y-2 h-fit max-h-[calc(100vh-11rem)] overflow-y-auto scrollbar-thin">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 px-2 py-1">
          Ruang Konsultasi ({conversations.length})
        </h3>
        {conversations.map((conv) => {
          const counterpart = user.id === conv.doctorId ? conv.patient : conv.doctor;
          const active = conv.id === conversationId;
          return (
            <button
              key={conv.id}
              onClick={() => navigate(`${baseChatPath}/${conv.id}`)}
              className={`w-full text-left p-3 rounded-xl border transition ${
                active
                  ? 'border-[#2563EB] bg-blue-50/60'
                  : 'border-slate-100 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[#172554] truncate">
                  {counterpart?.name || 'Konsultasi'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                <ModeBadge mode={conv.chatMode} />
                <StatusBadge status={conv.consultation?.status || 'active'} />
              </div>
              <p className="text-xs text-slate-500 truncate mt-1.5">
                {conv.messages?.[0]?.content || 'Belum ada pesan'}
              </p>
            </button>
          );
        })}
        {conversations.length === 0 && (
          <div className="text-xs text-slate-400 p-4 text-center">
            Belum ada sesi konsultasi.
          </div>
        )}
      </div>

      {/* Active Chat Room */}
      <div className="lg:col-span-3">
        {conversationId ? (
          <ChatRoomView conversationId={conversationId} />
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-400 flex flex-col items-center gap-2">
            <MessageSquare className="w-8 h-8 text-slate-300" />
            <p className="text-sm">Pilih ruang konsultasi di sebelah kiri untuk memulai chat.</p>
          </div>
        )}
      </div>
    </div>
  );
}
