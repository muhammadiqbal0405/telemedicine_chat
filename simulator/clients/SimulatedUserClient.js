const axios = require('axios');
const https = require('https');
const { io } = require('socket.io-client');
const { v4: uuidv4 } = require('uuid');

class SimulatedUserClient {
  constructor({ apiBaseUrl, wsBaseUrl, email, password, deviceId, chatMode = 'hybrid', allowSelfSigned = true }) {
    this.apiBaseUrl = apiBaseUrl.replace(/\/$/, '');
    this.wsBaseUrl = wsBaseUrl.replace(/\/$/, '');
    this.email = email;
    this.password = password;
    this.deviceId = deviceId || `sim-${uuidv4().slice(0, 8)}`;
    this.chatMode = chatMode;
    this.accessToken = null;
    this.refreshToken = null;
    this.user = null;
    this.socket = null;
    this.conversationId = null;
    this.messagesByUuid = new Map();
    this.acksByUuid = new Map();
    this.hasConnectedOnce = false;
    this.isOfflineSimulated = false;

    const httpsAgent = allowSelfSigned
      ? new https.Agent({ rejectUnauthorized: false })
      : undefined;

    this.http = axios.create({
      baseURL: this.apiBaseUrl,
      httpsAgent,
      headers: {
        'Content-Type': 'application/json',
        'x-client-type': 'simulator',
        'x-device-id': this.deviceId,
      },
    });
  }

  async login() {
    const res = await this.http.post('/auth/login', {
      email: this.email,
      password: this.password,
      deviceId: this.deviceId,
    });
    this.accessToken = res.data.data.accessToken;
    this.refreshToken = res.data.data.refreshToken;
    this.user = res.data.data.user;
    this.http.defaults.headers.common.Authorization = `Bearer ${this.accessToken}`;
    return this.user;
  }

  getLastSequence() {
    let maxSeq = 0;
    for (const msg of this.messagesByUuid.values()) {
      const seq = Number(msg.sequence_number ?? msg.sequenceNumber ?? 0);
      if (seq > maxSeq) maxSeq = seq;
    }
    return maxSeq;
  }

  mergeMessages(list) {
    for (const m of list) {
      const uuid = m.client_message_id || m.clientMessageId;
      if (!uuid) continue;
      this.messagesByUuid.set(uuid, m);
    }
  }

  getOrderedMessages() {
    return Array.from(this.messagesByUuid.values()).sort(
      (a, b) => Number(a.sequence_number ?? a.sequenceNumber ?? 0) - Number(b.sequence_number ?? b.sequenceNumber ?? 0)
    );
  }

  async connectToConversation(conversationId) {
    this.conversationId = conversationId;
    const ns = this.chatMode === 'websocket_only' ? '/ws-only' : '/hybrid';

    return new Promise((resolve, reject) => {
      this.socket = io(`${this.wsBaseUrl}${ns}`, {
        path: '/socket.io',
        transports: ['websocket', 'polling'],
        rejectUnauthorized: false,
        auth: {
          token: this.accessToken,
          device_id: this.deviceId,
        },
        reconnection: true,
        reconnectionDelay: 500,
      });

      const onInitialConnect = () => {
        const isReconnect = this.hasConnectedOnce;
        this.hasConnectedOnce = true;

        this.socket.emit('connection:authenticate', {
          token: this.accessToken,
          conversation_id: this.conversationId,
          device_id: this.deviceId,
        });

        this.socket.emit(
          'connection:reconnected',
          {
            conversation_id: this.conversationId,
            last_sequence: this.getLastSequence(),
            device_id: this.deviceId,
            is_initial_join: !isReconnect,
            is_reconnect: isReconnect,
          },
          async () => {
            // Hybrid recovers missed messages via REST API; WebSocket-Only NEVER calls /sync
            if (isReconnect && this.chatMode === 'hybrid') {
              await this.syncMissedMessages();
            }
            resolve();
          }
        );
      };

      this.socket.on('connect', onInitialConnect);
      this.socket.on('connect_error', (err) => {
        if (!this.hasConnectedOnce) reject(err);
      });

      this.socket.on('message:ack', (ack) => {
        this.acksByUuid.set(ack.client_message_id, ack);
      });

      this.socket.on('message:new', (msg) => {
        this.mergeMessages([msg]);
        if (msg.recipient_id === this.user.id && !this.isOfflineSimulated && this.socket?.connected) {
          this.socket.emit('message:received', {
            conversation_id: msg.conversation_id,
            message_id: msg.id,
            client_message_id: msg.client_message_id,
            sequence_number: msg.sequence_number,
            device_id: this.deviceId,
            client_received_at: new Date().toISOString(),
          });
        }
      });
    });
  }

  async syncMissedMessages() {
    if (this.chatMode !== 'hybrid') return [];
    let afterSeq = this.getLastSequence();
    let hasMore = true;
    const recovered = [];

    while (hasMore) {
      const res = await this.http.get(`/conversations/${this.conversationId}/messages/sync`, {
        params: { after_sequence: afterSeq, limit: 50 },
      });
      const batch = res.data.data || [];
      if (batch.length > 0) {
        this.mergeMessages(batch);
        recovered.push(...batch);
      }
      hasMore = Boolean(res.data.syncMeta?.hasMore);
      afterSeq = res.data.syncMeta?.nextAfterSequence ?? afterSeq;
      if (!hasMore || batch.length === 0) break;
    }

    return recovered;
  }

  async sendMessage(content, fixedClientUuid = null) {
    const clientMessageId = fixedClientUuid || uuidv4();
    const payload = {
      client_message_id: clientMessageId,
      conversation_id: this.conversationId,
      content,
      client_sent_at: new Date().toISOString(),
      device_id: this.deviceId,
    };

    return new Promise((resolve, reject) => {
      if (!this.socket || !this.socket.connected) {
        return reject(new Error('Socket disconnected'));
      }
      this.socket.emit('message:send', payload, (ackRes) => {
        if (ackRes?.ok) {
          this.acksByUuid.set(clientMessageId, ackRes.data);
          this.mergeMessages([
            {
              ...payload,
              id: ackRes.data.id,
              sequence_number: ackRes.data.sequence_number,
              sender_id: this.user.id,
              server_received_at: ackRes.data.server_received_at,
            },
          ]);
          resolve(ackRes.data);
        } else {
          reject(new Error(ackRes?.error?.message || 'Send failed'));
        }
      });
    });
  }

  disconnect() {
    this.isOfflineSimulated = true;
    if (this.socket) {
      this.socket.disconnect();
    }
  }

  async reconnect() {
    this.isOfflineSimulated = false;
    return new Promise((resolve) => {
      const onReconn = async () => {
        this.socket.off('connect', onReconn);
        // Wait briefly for connection:reconnected + optional REST sync to settle
        setTimeout(resolve, this.chatMode === 'hybrid' ? 500 : 200);
      };
      this.socket.on('connect', onReconn);
      this.socket.connect();
    });
  }

  close() {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
    }
  }
}

module.exports = { SimulatedUserClient };
