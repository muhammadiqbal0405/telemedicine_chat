const argon2 = require('argon2');
const { v4: uuidv4 } = require('uuid');
const prisma = require('../config/prisma');

async function hashPassword(password) {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });
}

async function main() {
  const existingAdmin = await prisma.user.findUnique({
    where: { email: 'admin@telemed-research.local' },
  });

  if (existingAdmin) {
    console.log('Seed data already initialized. Skipping.');
    return;
  }

  const defaultPassHash = await hashPassword('TelemedResearch!2026');

  const admin = await prisma.user.create({
    data: {
      name: 'Dr. Hendra Wijaya (Admin Peneliti)',
      email: 'admin@telemed-research.local',
      passwordHash: defaultPassHash,
      role: 'admin',
      isActive: true,
      phone: '081100000001',
    },
  });

  const doctor1 = await prisma.user.create({
    data: {
      name: 'dr. Nadia Kusuma, Sp.PD',
      email: 'doctor1@telemed-research.local',
      passwordHash: defaultPassHash,
      role: 'doctor',
      isActive: true,
      specialization: 'Penyakit Dalam (Internal Medicine)',
      strNumber: 'STR-FICT-001-2026',
      bio: 'Dokter spesialis penyakit dalam (data fiktif penelitian telemedis).',
      phone: '081100000101',
      gender: 'female',
    },
  });

  const doctor2 = await prisma.user.create({
    data: {
      name: 'dr. Raka Pratama, Sp.A',
      email: 'doctor2@telemed-research.local',
      passwordHash: defaultPassHash,
      role: 'doctor',
      isActive: true,
      specialization: 'Kesehatan Anak (Pediatrics)',
      strNumber: 'STR-FICT-002-2026',
      bio: 'Dokter spesialis anak untuk simulasi konsultasi klinis (data fiktif).',
      phone: '081100000102',
      gender: 'male',
    },
  });

  const doctor3 = await prisma.user.create({
    data: {
      name: 'dr. Sinta Maharani',
      email: 'doctor3@telemed-research.local',
      passwordHash: defaultPassHash,
      role: 'doctor',
      isActive: true,
      specialization: 'Dokter Umum (General Practitioner)',
      strNumber: 'STR-FICT-003-2026',
      bio: 'Dokter umum layanan konsultasi primer (data fiktif).',
      phone: '081100000103',
      gender: 'female',
    },
  });

  const patient1 = await prisma.user.create({
    data: {
      name: 'Budi Santoso (Pasien Uji 1)',
      email: 'patient1@telemed-research.local',
      passwordHash: defaultPassHash,
      role: 'patient',
      isActive: true,
      phone: '081100000201',
      gender: 'male',
      dateOfBirth: new Date('1994-05-14'),
    },
  });

  const patient2 = await prisma.user.create({
    data: {
      name: 'Ayu Lestari (Pasien Uji 2)',
      email: 'patient2@telemed-research.local',
      passwordHash: defaultPassHash,
      role: 'patient',
      isActive: true,
      phone: '081100000202',
      gender: 'female',
      dateOfBirth: new Date('1998-09-21'),
    },
  });

  // Create upcoming available schedules for doctors
  const doctors = [doctor1, doctor2, doctor3];
  const timeSlots = [
    { startTime: '09:00', endTime: '09:30' },
    { startTime: '10:00', endTime: '10:30' },
    { startTime: '13:00', endTime: '13:30' },
    { startTime: '15:00', endTime: '15:30' },
  ];

  const today = new Date();
  const createdSchedules = [];
  for (let dayOffset = 0; dayOffset < 3; dayOffset += 1) {
    const date = new Date(today);
    date.setDate(today.getDate() + dayOffset);
    const isoDate = new Date(date.toISOString().split('T')[0]);

    for (const doc of doctors) {
      for (const slot of timeSlots) {
        const sched = await prisma.doctorSchedule.create({
          data: {
            doctorId: doc.id,
            scheduleDate: isoDate,
            startTime: slot.startTime,
            endTime: slot.endTime,
            isAvailable: true,
            isBooked: false,
            notes: 'Slot konsultasi penelitian telemedis (fiktif)',
          },
        });
        createdSchedules.push(sched);
      }
    }
  }

  // Create DEMO baseline experiments (explicitly flagged isDemo: true)
  const demoHybridExp = await prisma.experiment.create({
    data: {
      name: '[DEMO] Baseline Hybrid Recovery',
      description: 'Data demonstrasi awal mode Hybrid (bukan hasil eksperimen skripsi aktual).',
      chatMode: 'hybrid',
      scenarioType: 'client_offline_recovery',
      disruptionType: 'client_offline',
      status: 'completed',
      isDemo: true,
      config: { totalMessages: 4, offlineDurationMs: 2000 },
      startedAt: new Date(Date.now() - 120000),
      disruptionStartedAt: new Date(Date.now() - 90000),
      recoveryCompletedAt: new Date(Date.now() - 88900),
      endedAt: new Date(Date.now() - 60000),
      createdById: admin.id,
    },
  });

  const demoWsExp = await prisma.experiment.create({
    data: {
      name: '[DEMO] Baseline WebSocket Only',
      description: 'Data demonstrasi awal mode WebSocket Only (bukan hasil eksperimen skripsi aktual).',
      chatMode: 'websocket_only',
      scenarioType: 'client_offline_recovery',
      disruptionType: 'client_offline',
      status: 'completed',
      isDemo: true,
      config: { totalMessages: 4, offlineDurationMs: 2000 },
      startedAt: new Date(Date.now() - 50000),
      disruptionStartedAt: new Date(Date.now() - 35000),
      endedAt: new Date(Date.now() - 10000),
      createdById: admin.id,
    },
  });

  // Mark first two schedules booked for active sample consultations
  const schedHybrid = createdSchedules[0];
  const schedWs = createdSchedules[1];

  await prisma.doctorSchedule.updateMany({
    where: { id: { in: [schedHybrid.id, schedWs.id] } },
    data: { isBooked: true, isAvailable: false },
  });

  const hybridConsultation = await prisma.consultation.create({
    data: {
      doctorId: doctor1.id,
      patientId: patient1.id,
      scheduleId: schedHybrid.id,
      experimentId: demoHybridExp.id,
      chatMode: 'hybrid',
      status: 'active',
      chiefComplaint: 'Simulasi keluhan demam ringan dan batuk 2 hari (data fiktif)',
      scheduledAt: new Date(),
      startedAt: new Date(),
    },
  });

  const hybridConv = await prisma.conversation.create({
    data: {
      consultationId: hybridConsultation.id,
      doctorId: doctor1.id,
      patientId: patient1.id,
      experimentId: demoHybridExp.id,
      chatMode: 'hybrid',
      lastSequence: 2,
    },
  });

  const msg1ClientId = uuidv4();
  const msg2ClientId = uuidv4();
  const now = Date.now();

  const m1 = await prisma.message.create({
    data: {
      clientMessageId: msg1ClientId,
      conversationId: hybridConv.id,
      sequenceNumber: 1,
      senderId: patient1.id,
      recipientId: doctor1.id,
      content: 'Selamat pagi dok, saya mengalami demam ringan sejak kemarin (DEMO).',
      clientSentAt: new Date(now - 95000),
      serverReceivedAt: new Date(now - 94950),
      clientReceivedAt: new Date(now - 94900),
      deliveryStatus: 'received',
    },
  });

  const m2 = await prisma.message.create({
    data: {
      clientMessageId: msg2ClientId,
      conversationId: hybridConv.id,
      sequenceNumber: 2,
      senderId: doctor1.id,
      recipientId: patient1.id,
      content: 'Selamat pagi, apakah ada gejala tambahan seperti nyeri tenggorokan? (DEMO)',
      clientSentAt: new Date(now - 89500),
      serverReceivedAt: new Date(now - 89450),
      clientReceivedAt: new Date(now - 88900),
      deliveryStatus: 'received',
    },
  });

  await prisma.messageReceipt.createMany({
    data: [
      {
        messageId: m1.id,
        conversationId: hybridConv.id,
        recipientId: doctor1.id,
        deviceId: 'demo-doctor-device-1',
        deliveryMethod: 'websocket',
        deliveredAt: new Date(now - 94920),
        receivedAt: new Date(now - 94900),
      },
      {
        messageId: m2.id,
        conversationId: hybridConv.id,
        recipientId: patient1.id,
        deviceId: 'demo-patient-device-1',
        deliveryMethod: 'rest_sync',
        deliveredAt: new Date(now - 88920),
        receivedAt: new Date(now - 88900),
      },
    ],
  });

  await prisma.experimentLog.createMany({
    data: [
      {
        experimentId: demoHybridExp.id,
        conversationId: hybridConv.id,
        messageId: msg1ClientId,
        sequenceNumber: 1,
        eventType: 'message_sent',
        actorId: patient1.id,
        chatMode: 'hybrid',
        eventTimestamp: new Date(now - 95000),
        metadata: { isDemo: true, deviceId: 'demo-patient-device-1' },
      },
      {
        experimentId: demoHybridExp.id,
        conversationId: hybridConv.id,
        messageId: msg1ClientId,
        sequenceNumber: 1,
        eventType: 'message_stored',
        actorId: patient1.id,
        chatMode: 'hybrid',
        eventTimestamp: new Date(now - 94950),
        metadata: { isDemo: true },
      },
      {
        experimentId: demoHybridExp.id,
        conversationId: hybridConv.id,
        messageId: msg1ClientId,
        sequenceNumber: 1,
        eventType: 'message_received_ack',
        actorId: doctor1.id,
        chatMode: 'hybrid',
        eventTimestamp: new Date(now - 94900),
        metadata: { isDemo: true, deviceId: 'demo-doctor-device-1' },
      },
      {
        experimentId: demoHybridExp.id,
        conversationId: hybridConv.id,
        eventType: 'connection_disconnected',
        actorId: patient1.id,
        chatMode: 'hybrid',
        eventTimestamp: new Date(now - 90000),
        metadata: { isDemo: true, reason: 'simulated_offline' },
      },
      {
        experimentId: demoHybridExp.id,
        conversationId: hybridConv.id,
        messageId: msg2ClientId,
        sequenceNumber: 2,
        eventType: 'message_stored',
        actorId: doctor1.id,
        chatMode: 'hybrid',
        eventTimestamp: new Date(now - 89450),
        metadata: { isDemo: true },
      },
      {
        experimentId: demoHybridExp.id,
        conversationId: hybridConv.id,
        eventType: 'connection_reconnected',
        actorId: patient1.id,
        chatMode: 'hybrid',
        eventTimestamp: new Date(now - 89000),
        metadata: { isDemo: true },
      },
      {
        experimentId: demoHybridExp.id,
        conversationId: hybridConv.id,
        eventType: 'recovery_started',
        actorId: patient1.id,
        chatMode: 'hybrid',
        eventTimestamp: new Date(now - 88980),
        metadata: { isDemo: true, afterSequence: 1 },
      },
      {
        experimentId: demoHybridExp.id,
        conversationId: hybridConv.id,
        messageId: msg2ClientId,
        sequenceNumber: 2,
        eventType: 'recovery_message_received',
        actorId: patient1.id,
        chatMode: 'hybrid',
        eventTimestamp: new Date(now - 88920),
        metadata: { isDemo: true },
      },
      {
        experimentId: demoHybridExp.id,
        conversationId: hybridConv.id,
        eventType: 'recovery_completed',
        actorId: patient1.id,
        chatMode: 'hybrid',
        eventTimestamp: new Date(now - 88900),
        metadata: { isDemo: true, recoveredCount: 1 },
      },
    ],
  });

  // Also seed a WebSocket-only consultation for immediate side-by-side manual testing
  const wsConsultation = await prisma.consultation.create({
    data: {
      doctorId: doctor1.id,
      patientId: patient2.id,
      scheduleId: schedWs.id,
      experimentId: demoWsExp.id,
      chatMode: 'websocket_only',
      status: 'active',
      chiefComplaint: 'Simulasi konsultasi kontrol rutin (mode WebSocket Only, fiktif)',
      scheduledAt: new Date(),
      startedAt: new Date(),
    },
  });

  const wsConv = await prisma.conversation.create({
    data: {
      consultationId: wsConsultation.id,
      doctorId: doctor1.id,
      patientId: patient2.id,
      experimentId: demoWsExp.id,
      chatMode: 'websocket_only',
      lastSequence: 2,
    },
  });

  const wsMsg1Id = uuidv4();
  const wsMsg2Id = uuidv4();

  const wm1 = await prisma.message.create({
    data: {
      clientMessageId: wsMsg1Id,
      conversationId: wsConv.id,
      sequenceNumber: 1,
      senderId: patient2.id,
      recipientId: doctor1.id,
      content: 'Halo dok, saya ingin konsultasi kontrol tekanan darah (DEMO WS-Only).',
      clientSentAt: new Date(now - 45000),
      serverReceivedAt: new Date(now - 44950),
      clientReceivedAt: new Date(now - 44900),
      deliveryStatus: 'received',
    },
  });

  await prisma.message.create({
    data: {
      clientMessageId: wsMsg2Id,
      conversationId: wsConv.id,
      sequenceNumber: 2,
      senderId: doctor1.id,
      recipientId: patient2.id,
      content: 'Baik, pesan ini dikirim saat pasien offline dan tidak dipulihkan di mode WS-Only (DEMO).',
      clientSentAt: new Date(now - 32000),
      serverReceivedAt: new Date(now - 31950),
      deliveryStatus: 'stored',
    },
  });

  await prisma.messageReceipt.create({
    data: {
      messageId: wm1.id,
      conversationId: wsConv.id,
      recipientId: doctor1.id,
      deviceId: 'demo-doctor-device-1',
      deliveryMethod: 'websocket',
      deliveredAt: new Date(now - 44920),
      receivedAt: new Date(now - 44900),
    },
  });

  await prisma.experimentLog.createMany({
    data: [
      {
        experimentId: demoWsExp.id,
        conversationId: wsConv.id,
        messageId: wsMsg1Id,
        sequenceNumber: 1,
        eventType: 'message_sent',
        actorId: patient2.id,
        chatMode: 'websocket_only',
        eventTimestamp: new Date(now - 45000),
        metadata: { isDemo: true },
      },
      {
        experimentId: demoWsExp.id,
        conversationId: wsConv.id,
        messageId: wsMsg1Id,
        sequenceNumber: 1,
        eventType: 'message_received_ack',
        actorId: doctor1.id,
        chatMode: 'websocket_only',
        eventTimestamp: new Date(now - 44900),
        metadata: { isDemo: true },
      },
      {
        experimentId: demoWsExp.id,
        conversationId: wsConv.id,
        eventType: 'connection_disconnected',
        actorId: patient2.id,
        chatMode: 'websocket_only',
        eventTimestamp: new Date(now - 35000),
        metadata: { isDemo: true },
      },
      {
        experimentId: demoWsExp.id,
        conversationId: wsConv.id,
        messageId: wsMsg2Id,
        sequenceNumber: 2,
        eventType: 'message_stored',
        actorId: doctor1.id,
        chatMode: 'websocket_only',
        eventTimestamp: new Date(now - 31950),
        metadata: { isDemo: true, missedDuringOffline: true },
      },
      {
        experimentId: demoWsExp.id,
        conversationId: wsConv.id,
        eventType: 'connection_reconnected',
        actorId: patient2.id,
        chatMode: 'websocket_only',
        eventTimestamp: new Date(now - 20000),
        metadata: { isDemo: true, restSyncSkipped: true },
      },
    ],
  });

  console.log('Seed completed successfully!');
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
