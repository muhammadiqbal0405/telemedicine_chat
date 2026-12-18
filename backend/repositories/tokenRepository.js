const prisma = require('../config/prisma');

async function createRefreshToken({ userId, tokenHash, deviceId, expiresAt }) {
  return prisma.refreshToken.create({
    data: {
      userId,
      tokenHash,
      deviceId: deviceId || null,
      expiresAt,
    },
  });
}

async function findByTokenHash(tokenHash) {
  return prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });
}

async function rotateRefreshToken(oldTokenHash, newRecordData) {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.refreshToken.updateMany({
      where: {
        tokenHash: oldTokenHash,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
        replacedByTokenHash: newRecordData.tokenHash,
      },
    });

    if (updated.count === 0) {
      return null;
    }

    return tx.refreshToken.create({
      data: newRecordData,
    });
  });
}

async function revokeByTokenHash(tokenHash) {
  return prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

async function revokeAllForUser(userId) {
  return prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

module.exports = {
  createRefreshToken,
  findByTokenHash,
  rotateRefreshToken,
  revokeByTokenHash,
  revokeAllForUser,
};
