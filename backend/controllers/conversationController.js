const messageService = require('../services/messageService');

async function listConversations(req, res, next) {
  try {
    const conversations = await messageService.listUserConversations(req.user);
    res.json({ success: true, data: conversations });
  } catch (err) {
    next(err);
  }
}

async function getConversation(req, res, next) {
  try {
    const conversation = await messageService.getConversation(req.user, req.params.id);
    res.json({ success: true, data: conversation });
  } catch (err) {
    next(err);
  }
}

async function getMessagesHistory(req, res, next) {
  try {
    const { page, limit } = req.query;
    const result = await messageService.getMessagesHistory(req.user, req.params.id, {
      page: Number(page) || 1,
      limit: Number(limit) || 50,
    });
    res.json({ success: true, data: result.items, pagination: result.pagination });
  } catch (err) {
    next(err);
  }
}

async function syncMessages(req, res, next) {
  try {
    const afterSequence = Number(req.query.after_sequence ?? req.query.afterSequence ?? 0);
    const limit = Number(req.query.limit ?? 50);
    const deviceId = req.headers['x-device-id'] || req.query.device_id || 'web-client';

    const result = await messageService.syncMissedMessages(req.user, req.params.id, {
      afterSequence,
      limit,
      deviceId: String(deviceId),
    });

    res.json({
      success: true,
      data: result.messages,
      syncMeta: {
        afterSequence: result.afterSequence,
        nextAfterSequence: result.nextAfterSequence,
        hasMore: result.hasMore,
        limit: result.limit,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listConversations,
  getConversation,
  getMessagesHistory,
  syncMessages,
};
