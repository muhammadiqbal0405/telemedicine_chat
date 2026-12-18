const experimentRepository = require('../repositories/experimentRepository');
const { logResearchEvent } = require('../experiment/researchLogger');
const { computeExperimentMetrics } = require('../experiment/metricsCalculator');

async function createExperiment(actorId, payload) {
  return experimentRepository.createExperiment({
    name: payload.name,
    description: payload.description || null,
    chatMode: payload.chatMode,
    scenarioType: payload.scenarioType || 'manual_consultation',
    disruptionType: payload.disruptionType || 'none',
    status: payload.status || 'planned',
    isDemo: Boolean(payload.isDemo),
    config: payload.config || {},
    createdById: actorId,
  });
}

async function startExperiment(id, actorId) {
  const exp = await experimentRepository.findById(id);
  if (!exp) {
    const err = new Error('Eksperimen tidak ditemukan.');
    err.statusCode = 404;
    throw err;
  }

  return experimentRepository.updateExperiment(id, {
    status: 'running',
    startedAt: exp.startedAt || new Date(),
  });
}

async function markDisruption(id, { disruptionType, actorId, conversationId, eventType }) {
  const exp = await experimentRepository.findById(id);
  if (!exp) {
    const err = new Error('Eksperimen tidak ditemukan.');
    err.statusCode = 404;
    throw err;
  }

  const now = new Date();
  const updated = await experimentRepository.updateExperiment(id, {
    disruptionType: disruptionType || exp.disruptionType,
    disruptionStartedAt: now,
  });

  await logResearchEvent({
    experimentId: id,
    conversationId: conversationId || null,
    actorId: actorId || null,
    chatMode: exp.chatMode,
    eventType: eventType || 'connection_disconnected',
    eventTimestamp: now,
    metadata: { disruptionType: disruptionType || exp.disruptionType },
  });

  return updated;
}

async function completeExperiment(id, status = 'completed') {
  const exp = await experimentRepository.findById(id);
  if (!exp) {
    const err = new Error('Eksperimen tidak ditemukan.');
    err.statusCode = 404;
    throw err;
  }

  return experimentRepository.updateExperiment(id, {
    status,
    endedAt: new Date(),
  });
}

function formatExperimentWithMetrics(exp) {
  const conversations = exp.conversations || [];
  const messages = conversations.flatMap((c) => c.messages || []);
  const receipts = conversations.flatMap((c) => c.receipts || []);
  const logs = exp.logs || [];

  const metrics = computeExperimentMetrics({
    experiment: exp,
    conversations,
    messages,
    receipts,
    logs,
  });

  return {
    id: exp.id,
    name: exp.name,
    description: exp.description,
    chatMode: exp.chatMode,
    scenarioType: exp.scenarioType,
    disruptionType: exp.disruptionType,
    status: exp.status,
    isDemo: exp.isDemo,
    config: exp.config,
    disruptionStartedAt: exp.disruptionStartedAt,
    recoveryCompletedAt: exp.recoveryCompletedAt,
    startedAt: exp.startedAt,
    endedAt: exp.endedAt,
    createdAt: exp.createdAt,
    createdBy: exp.createdBy,
    metrics,
  };
}

async function listExperimentsWithMetrics(filters = {}) {
  const experiments = await experimentRepository.listExperiments(filters);
  return experiments.map(formatExperimentWithMetrics);
}

async function getExperimentDetail(id) {
  const exp = await experimentRepository.findById(id);
  if (!exp) {
    const err = new Error('Eksperimen tidak ditemukan.');
    err.statusCode = 404;
    throw err;
  }

  return {
    ...formatExperimentWithMetrics(exp),
    conversations: exp.conversations,
    logs: exp.logs,
  };
}

async function getResearchDashboardMetrics(filters = {}) {
  const experiments = await listExperimentsWithMetrics(filters);

  const summarizeGroup = (items) => {
    if (items.length === 0) {
      return {
        experimentCount: 0,
        avgConsistencyPercent: 0,
        totalSequenceViolations: 0,
        outOfOrderTotal: 0,
        duplicateTotal: 0,
        missingSequenceTotal: 0,
        lateDeliveryTotal: 0,
        avgRecoveryTimeMs: null,
        totalUniqueMessages: 0,
        totalIdenticalMessages: 0,
        totalLostMessages: 0,
      };
    }

    const totalUniqueMessages = items.reduce((s, e) => s + e.metrics.totalUniqueMessagesSent, 0);
    const totalIdenticalMessages = items.reduce((s, e) => s + e.metrics.identicalMessagesCount, 0);
    const totalLostMessages = items.reduce((s, e) => s + e.metrics.lostMessagesCount, 0);
    const avgConsistencyPercent = Number(
      (
        items.reduce((s, e) => s + e.metrics.consistencyPercent, 0) / items.length
      ).toFixed(2)
    );
    const totalSequenceViolations = items.reduce(
      (s, e) => s + e.metrics.sequenceViolations.total,
      0
    );
    const outOfOrderTotal = items.reduce(
      (s, e) => s + e.metrics.sequenceViolations.outOfOrder,
      0
    );
    const duplicateTotal = items.reduce(
      (s, e) => s + e.metrics.sequenceViolations.duplicate,
      0
    );
    const missingSequenceTotal = items.reduce(
      (s, e) => s + e.metrics.sequenceViolations.missingSequence,
      0
    );
    const lateDeliveryTotal = items.reduce(
      (s, e) => s + e.metrics.sequenceViolations.lateDelivery,
      0
    );

    const recoveryTimes = items
      .map((e) => e.metrics.recoveryTimeMs)
      .filter((v) => typeof v === 'number');

    const avgRecoveryTimeMs =
      recoveryTimes.length > 0
        ? Math.round(recoveryTimes.reduce((a, b) => a + b, 0) / recoveryTimes.length)
        : null;

    return {
      experimentCount: items.length,
      avgConsistencyPercent,
      totalSequenceViolations,
      outOfOrderTotal,
      duplicateTotal,
      missingSequenceTotal,
      lateDeliveryTotal,
      avgRecoveryTimeMs,
      totalUniqueMessages,
      totalIdenticalMessages,
      totalLostMessages,
    };
  };

  const hybridExps = experiments.filter((e) => e.chatMode === 'hybrid');
  const wsOnlyExps = experiments.filter((e) => e.chatMode === 'websocket_only');

  return {
    overall: summarizeGroup(experiments),
    byMode: {
      hybrid: summarizeGroup(hybridExps),
      websocket_only: summarizeGroup(wsOnlyExps),
    },
    experiments,
  };
}

async function listLogs(filters) {
  return experimentRepository.listLogs(filters);
}

async function createResearchLog(payload) {
  return logResearchEvent(payload);
}

module.exports = {
  createExperiment,
  startExperiment,
  markDisruption,
  completeExperiment,
  listExperimentsWithMetrics,
  getExperimentDetail,
  getResearchDashboardMetrics,
  listLogs,
  createResearchLog,
};
