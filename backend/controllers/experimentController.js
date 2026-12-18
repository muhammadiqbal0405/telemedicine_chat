const researchService = require('../services/researchService');

async function listExperiments(req, res, next) {
  try {
    const { chatMode, disruptionType, status, startDate, endDate, includeDemo } = req.query;
    const experiments = await researchService.listExperimentsWithMetrics({
      chatMode: chatMode || undefined,
      disruptionType: disruptionType || undefined,
      status: status || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      includeDemo: includeDemo === 'false' ? false : true,
    });
    res.json({ success: true, data: experiments });
  } catch (err) {
    next(err);
  }
}

async function createExperiment(req, res, next) {
  try {
    const exp = await researchService.createExperiment(req.user.id, req.body);
    res.status(201).json({
      success: true,
      message: 'Eksperimen penelitian berhasil dibuat.',
      data: exp,
    });
  } catch (err) {
    next(err);
  }
}

async function getExperimentDetail(req, res, next) {
  try {
    const detail = await researchService.getExperimentDetail(req.params.id);
    res.json({ success: true, data: detail });
  } catch (err) {
    next(err);
  }
}

async function startExperiment(req, res, next) {
  try {
    const exp = await researchService.startExperiment(req.params.id, req.user.id);
    res.json({ success: true, message: 'Eksperimen dimulai.', data: exp });
  } catch (err) {
    next(err);
  }
}

async function markDisruption(req, res, next) {
  try {
    const exp = await researchService.markDisruption(req.params.id, {
      ...req.body,
      actorId: req.user.id,
    });
    res.json({ success: true, message: 'Gangguan dicatat.', data: exp });
  } catch (err) {
    next(err);
  }
}

async function completeExperiment(req, res, next) {
  try {
    const exp = await researchService.completeExperiment(req.params.id, req.body?.status || 'completed');
    res.json({ success: true, message: 'Eksperimen selesai.', data: exp });
  } catch (err) {
    next(err);
  }
}

async function getMetrics(req, res, next) {
  try {
    const { chatMode, disruptionType, startDate, endDate, includeDemo } = req.query;
    const summary = await researchService.getResearchDashboardMetrics({
      chatMode: chatMode || undefined,
      disruptionType: disruptionType || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      includeDemo: includeDemo === 'false' ? false : true,
    });
    res.json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
}

async function listLogs(req, res, next) {
  try {
    const { experimentId, conversationId, chatMode, eventType, startDate, endDate, page, limit } =
      req.query;
    const result = await researchService.listLogs({
      experimentId: experimentId || undefined,
      conversationId: conversationId || undefined,
      chatMode: chatMode || undefined,
      eventType: eventType || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      page: Number(page) || 1,
      limit: Number(limit) || 100,
    });
    res.json({ success: true, data: result.items, pagination: result.pagination });
  } catch (err) {
    next(err);
  }
}

async function createLog(req, res, next) {
  try {
    const log = await researchService.createResearchLog({
      ...req.body,
      actorId: req.user.id,
    });
    res.status(201).json({ success: true, data: log });
  } catch (err) {
    next(err);
  }
}

async function exportExperimentJson(req, res, next) {
  try {
    const detail = await researchService.getExperimentDetail(req.params.id);
    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="experiment-${detail.chatMode}-${detail.id}.json"`
    );
    res.send(JSON.stringify(detail, null, 2));
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listExperiments,
  createExperiment,
  getExperimentDetail,
  startExperiment,
  markDisruption,
  completeExperiment,
  getMetrics,
  listLogs,
  createLog,
  exportExperimentJson,
};
