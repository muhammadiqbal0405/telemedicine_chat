const prisma = require('../config/prisma');

async function storeMessageIdempotent({
  clientMessageId,
  conversationId,
  senderId,
  recipientId,
  content,
  clientSentAt,
}) {
  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.message.findUnique({
        where: {
          conversationId_clientMessageId: {
            conversationId,
            clientMessageId,
          },
        },
        include: { receipts: true },
      });

      if (existing) {
        return { message: existing, isDuplicate: true };
      }

      const updatedConv = await tx.conversation.update({
        where: { id: conversationId },
        data: { lastSequence: { increment: 1 } },
        select: { id: true, lastSequence: true },
      });

      const created = await tx.message.create({
        data: {
          clientMessageId,
          conversationId,
          sequenceNumber: updatedConv.lastSequence,
          senderId,
          recipientId,
          content,
          clientSentAt: new Date(clientSentAt),
          serverReceivedAt: new Date(),
          deliveryStatus: 'stored',
        },
        include: { receipts: true },
      });

      return { message: created, isDuplicate: false };
    });
  } catch (err) {
    // Handle concurrent identical UUID retry safely
    if (err.code === 'P2002') {
      const existing = await prisma.message.findUnique({
        where: {
          conversationId_clientMessageId: {
            conversationId,
            clientMessageId,
          },
        },
        include: { receipts: true },
      });
      if (existing) {
        return { message: existing, isDuplicate: true };
      }
    }
    throw err;
  }
}

async function getMessagesHistory(conversationId, { page = 1, limit = 50 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
  const safePage = Math.max(Number(page) || 1, 1);
  const skip = (safePage - 1) * safeLimit;

  const [total, items] = await Promise.all([
    prisma.message.count({ where: { conversationId } }),
    prisma.message.findMany({
      where: { conversationId },
      include: { receipts: true },
      orderBy: { sequenceNumber: 'asc' },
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

async function syncMessagesAfterSequence(conversationId, afterSequence = 0, limit = 50) {
  const safeAfter = Math.max(Number(afterSequence) || 0, 0);
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);

  const rows = await prisma.message.findMany({
    where: {
      conversationId,
      sequenceNumber: { gt: safeAfter },
    },
    include: { receipts: true },
    orderBy: { sequenceNumber: 'asc' },
    take: safeLimit + 1,
  });

  const hasMore = rows.length > safeLimit;
  const messages = hasMore ? rows.slice(0, safeLimit) : rows;
  const lastReturnedSequence =
    messages.length > 0 ? messages[messages.length - 1].sequenceNumber : safeAfter;

  return {
    messages,
    hasMore,
    afterSequence: safeAfter,
    nextAfterSequence: lastReturnedSequence,
    limit: safeLimit,
  };
}

async function findMessageByIdOrClientId(conversationId, messageIdentifier) {
  return prisma.message.findFirst({
    where: {
      conversationId,
      OR: [{ id: messageIdentifier }, { clientMessageId: messageIdentifier }],
    },
  });
}

async function markDelivered(messageId) {
  return prisma.message.updateMany({
    where: {
      id: messageId,
      deliveryStatus: 'stored',
    },
    data: { deliveryStatus: 'delivered' },
  });
}

async function upsertReceipt({
  messageId,
  conversationId,
  recipientId,
  deviceId,
  deliveryMethod = 'websocket',
  deliveredAt = new Date(),
  receivedAt = new Date(),
}) {
  return prisma.$transaction(async (tx) => {
    const receipt = await tx.messageReceipt.upsert({
      where: {
        messageId_recipientId_deviceId: {
          messageId,
          recipientId,
          deviceId,
        },
      },
      update: {
        receivedAt,
        deliveryMethod,
      },
      create: {
        messageId,
        conversationId,
        recipientId,
        deviceId,
        deliveryMethod,
        deliveredAt,
        receivedAt,
      },
    });

    await tx.message.updateMany({
      where: { id: messageId },
      data: {
        deliveryStatus: 'received',
      },
    });

    await tx.message.updateMany({
      where: { id: messageId, clientReceivedAt: null },
      data: {
        clientReceivedAt: receivedAt,
      },
    });

    return receipt;
  });
}

module.exports = {
  storeMessageIdempotent,
  getMessagesHistory,
  syncMessagesAfterSequence,
  findMessageByIdOrClientId,
  markDelivered,
  upsertReceipt,
};
