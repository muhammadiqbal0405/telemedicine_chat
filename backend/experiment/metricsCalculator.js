/**
 * Research Metrics Calculator
 * Implements formulas required by Section 15:
 * A. Consistency:
 *    K = (Identical messages across sender, recipient, and DB / Unique messages sent) * 100%
 *    Distinguishes messages pending while offline vs truly lost/unrecovered messages.
 * B. Message Order:
 *    Counts out-of-order, duplicate, missing sequence, and late delivery violations.
 * C. Recovery Time:
 *    Recovery Time = recovery_completed timestamp - disruption_started / connection_disconnected timestamp (ms)
 */

function computeExperimentMetrics({ experiment, conversations = [], messages = [], receipts = [], logs = [] }) {
  const sentLogs = logs.filter((l) => l.eventType === 'message_sent' && l.messageId);
  const uniqueSentIds = new Set(sentLogs.map((l) => l.messageId));
  const dbMessageByClientId = new Map();
  const dbMessagesByConv = new Map();

  for (const msg of messages) {
    dbMessageByClientId.set(`${msg.conversationId}:${msg.clientMessageId}`, msg);
    if (!dbMessagesByConv.has(msg.conversationId)) {
      dbMessagesByConv.set(msg.conversationId, []);
    }
    dbMessagesByConv.get(msg.conversationId).push(msg);
  }

  const receiptsByMessageId = new Map();
  for (const r of receipts) {
    if (!receiptsByMessageId.has(r.messageId)) {
      receiptsByMessageId.set(r.messageId, []);
    }
    receiptsByMessageId.get(r.messageId).push(r);
  }

  // Unique messages sent: prefer sentLogs if present, otherwise fall back to stored messages
  const totalUniqueMessagesSent =
    uniqueSentIds.size > 0 ? uniqueSentIds.size : messages.length;

  let identicalMessagesCount = 0;
  let pendingOfflineMessagesCount = 0;
  let lostMessagesCount = 0;
  let lateDeliveryCount = 0;

  // Check each message in DB
  for (const msg of messages) {
    const msgReceipts = receiptsByMessageId.get(msg.id) || [];
    const recipientReceipt = msgReceipts.find((r) => r.recipientId === msg.recipientId);

    const hasValidFields =
      Boolean(msg.clientMessageId) &&
      Boolean(msg.conversationId) &&
      Number.isInteger(msg.sequenceNumber) &&
      Boolean(msg.senderId) &&
      Boolean(msg.recipientId) &&
      typeof msg.content === 'string';

    if (hasValidFields && recipientReceipt) {
      identicalMessagesCount += 1;
      if (recipientReceipt.deliveryMethod === 'rest_sync') {
        lateDeliveryCount += 1;
      }
    } else if (hasValidFields && !recipientReceipt) {
      // Distinguish offline-pending vs unrecovered/lost after reconnect
      const reconnectAfterMsg = logs.some(
        (l) =>
          l.conversationId === msg.conversationId &&
          l.eventType === 'connection_reconnected' &&
          new Date(l.eventTimestamp).getTime() >= new Date(msg.serverReceivedAt).getTime()
      );
      if (reconnectAfterMsg) {
        lostMessagesCount += 1;
      } else {
        pendingOfflineMessagesCount += 1;
      }
    }
  }

  // Any sent message UUID that never reached DB is truly lost
  for (const log of sentLogs) {
    const key = `${log.conversationId}:${log.messageId}`;
    if (!dbMessageByClientId.has(key)) {
      lostMessagesCount += 1;
    }
  }

  const consistencyPercent =
    totalUniqueMessagesSent > 0
      ? Number(((identicalMessagesCount / totalUniqueMessagesSent) * 100).toFixed(2))
      : 100;

  // B. Message Order Violations
  let outOfOrderCount = 0;
  let duplicateCount = 0;
  let missingSequenceCount = 0;

  // Duplicate attempts logged or detected via repeated message_sent with same messageId
  const sentCounts = new Map();
  for (const l of sentLogs) {
    const k = `${l.conversationId || 'none'}:${l.messageId}`;
    sentCounts.set(k, (sentCounts.get(k) || 0) + 1);
  }
  for (const count of sentCounts.values()) {
    if (count > 1) {
      duplicateCount += count - 1;
    }
  }
  // Also count explicit duplicate_rejected metadata if logged
  duplicateCount += logs.filter((l) => l.metadata && l.metadata.duplicateDetected === true).length;

  // Check sequence gaps and delivery order per conversation
  for (const [convId, convMsgs] of dbMessagesByConv.entries()) {
    const sortedBySeq = [...convMsgs].sort((a, b) => a.sequenceNumber - b.sequenceNumber);

    // Missing sequence numbers between 1..maxSeq
    if (sortedBySeq.length > 0) {
      const maxSeq = sortedBySeq[sortedBySeq.length - 1].sequenceNumber;
      const presentSeqs = new Set(sortedBySeq.map((m) => m.sequenceNumber));
      for (let s = 1; s <= maxSeq; s += 1) {
        if (!presentSeqs.has(s)) {
          missingSequenceCount += 1;
        }
      }
    }

    // Check recipient arrival order from message_received_ack / message_delivered logs
    const deliveryLogs = logs
      .filter(
        (l) =>
          l.conversationId === convId &&
          (l.eventType === 'message_received_ack' || l.eventType === 'recovery_message_received') &&
          Number.isInteger(l.sequenceNumber)
      )
      .sort((a, b) => new Date(a.eventTimestamp) - new Date(b.eventTimestamp));

    let maxSeenSeq = 0;
    for (const dl of deliveryLogs) {
      if (dl.sequenceNumber < maxSeenSeq) {
        outOfOrderCount += 1;
      } else {
        maxSeenSeq = dl.sequenceNumber;
      }
    }
  }

  const totalSequenceViolations = outOfOrderCount + duplicateCount + missingSequenceCount;

  // C. Recovery Time (ms)
  let recoveryTimeMs = null;
  let disruptionStart = experiment?.disruptionStartedAt
    ? new Date(experiment.disruptionStartedAt).getTime()
    : null;
  let recoveryEnd = experiment?.recoveryCompletedAt
    ? new Date(experiment.recoveryCompletedAt).getTime()
    : null;

  if (!disruptionStart) {
    const firstDisruptionLog = logs.find(
      (l) => l.eventType === 'connection_disconnected' || l.eventType === 'server_restarted'
    );
    if (firstDisruptionLog) {
      disruptionStart = new Date(firstDisruptionLog.eventTimestamp).getTime();
    }
  }

  if (!recoveryEnd) {
    const recoveryCompletedLogs = logs.filter((l) => l.eventType === 'recovery_completed');
    if (recoveryCompletedLogs.length > 0) {
      const lastRecovery = recoveryCompletedLogs[recoveryCompletedLogs.length - 1];
      recoveryEnd = new Date(lastRecovery.eventTimestamp).getTime();
    }
  }

  if (disruptionStart && recoveryEnd && recoveryEnd >= disruptionStart) {
    recoveryTimeMs = recoveryEnd - disruptionStart;
  }

  // Also calculate pure sync duration (recovery_completed - recovery_started) if available
  let syncDurationMs = null;
  const recoveryStartedLog = logs.find((l) => l.eventType === 'recovery_started');
  const recoveryCompletedLog = [...logs].reverse().find((l) => l.eventType === 'recovery_completed');
  if (recoveryStartedLog && recoveryCompletedLog) {
    const startTs = new Date(recoveryStartedLog.eventTimestamp).getTime();
    const endTs = new Date(recoveryCompletedLog.eventTimestamp).getTime();
    if (endTs >= startTs) {
      syncDurationMs = endTs - startTs;
    }
  }

  return {
    experimentId: experiment?.id || null,
    name: experiment?.name || null,
    chatMode: experiment?.chatMode || null,
    scenarioType: experiment?.scenarioType || null,
    disruptionType: experiment?.disruptionType || 'none',
    status: experiment?.status || null,
    isDemo: Boolean(experiment?.isDemo),
    conversationCount: conversations.length,
    totalUniqueMessagesSent,
    identicalMessagesCount,
    pendingOfflineMessagesCount,
    lostMessagesCount,
    consistencyPercent,
    sequenceViolations: {
      total: totalSequenceViolations,
      outOfOrder: outOfOrderCount,
      duplicate: duplicateCount,
      missingSequence: missingSequenceCount,
      lateDelivery: lateDeliveryCount,
    },
    recoveryTimeMs,
    syncDurationMs,
    createdAt: experiment?.createdAt || null,
  };
}

module.exports = {
  computeExperimentMetrics,
};
