const prisma = require('../config/prisma');

async function createExperiment(data) {
  return prisma.experiment.create({
    data,
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });
}

async function findById(id) {
  return prisma.experiment.findUnique({
    where: { id },
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
      conversations: {
        include: {
          messages: { orderBy: { sequenceNumber: 'asc' } },
          receipts: true,
        },
      },
      logs: {
        orderBy: { eventTimestamp: 'asc' },
      },
    },
  });
}

async function listExperiments({ chatMode, disruptionType, status, startDate, endDate, includeDemo = true } = {}) {
  const where = {};
  if (chatMode) where.chatMode = chatMode;
  if (disruptionType) where.disruptionType = disruptionType;
  if (status) where.status = status;
  if (!includeDemo) where.isDemo = false;
  if (startDate || endDate) {
    where.createdAt = {};
    if (startDate) where.createdAt.gte = new Date(startDate);
    if (endDate) where.createdAt.lte = new Date(endDate);
  }

  return prisma.experiment.findMany({
    where,
    include: {
      createdBy: { select: { id: true, name: true } },
      conversations: {
        include: {
          messages: true,
          receipts: true,
        },
      },
      logs: {
        orderBy: { eventTimestamp: 'asc' },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
}

async function updateExperiment(id, data) {
  return prisma.experiment.update({
    where: { id },
    data,
  });
}

async function listLogs({
  experimentId,
  conversationId,
  chatMode,
  eventType,
  startDate,
  endDate,
  page = 1,
  limit = 100,
} = {}) {
  const where = {};
  if (experimentId) where.experimentId = experimentId;
  if (conversationId) where.conversationId = conversationId;
  if (chatMode) where.chatMode = chatMode;
  if (eventType) where.eventType = eventType;
  if (startDate || endDate) {
    where.eventTimestamp = {};
    if (startDate) where.eventTimestamp.gte = new Date(startDate);
    if (endDate) where.eventTimestamp.lte = new Date(endDate);
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 500);
  const safePage = Math.max(Number(page) || 1, 1);
  const skip = (safePage - 1) * safeLimit;

  const [total, items] = await Promise.all([
    prisma.experimentLog.count({ where }),
    prisma.experimentLog.findMany({
      where,
      orderBy: { eventTimestamp: 'desc' },
      skip,
      take: safeLimit,
    }),
  ]);

  return {
    items,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
}

module.exports = {
  createExperiment,
  findById,
  listExperiments,
  updateExperiment,
  listLogs,
};
