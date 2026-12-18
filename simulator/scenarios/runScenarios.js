const { execSync } = require('child_process');
const { v4: uuidv4 } = require('uuid');
const { SimulatedUserClient } = require('../clients/SimulatedUserClient');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const SCENARIO_META = {
  1: { key: 'two_way_alternating', name: 'Two-Way Alternating Messages', disruptionType: 'none' },
  2: { key: 'rapid_consecutive', name: 'Rapid Consecutive Messages', disruptionType: 'none' },
  3: { key: 'two_devices', name: 'One Account on Two Devices', disruptionType: 'none' },
  4: { key: 'client_offline_recovery', name: 'Client Offline Recovery', disruptionType: 'client_offline' },
  5: { key: 'websocket_disconnect', name: 'WebSocket Disconnect & UUID Retry', disruptionType: 'ws_disconnect' },
  6: { key: 'server_restart', name: 'Server Restart Persistence & Recovery', disruptionType: 'server_restart' },
  7: { key: 'repeated_failures', name: 'Repeated Connection Failures', disruptionType: 'repeated_disconnect' },
};

async function setupExperimentAndConsultation(adminClient, { chatMode, scenarioMeta, doctorId, patientId, config }) {
  const expRes = await adminClient.http.post('/experiments', {
    name: `[SIM] ${scenarioMeta.name} (${chatMode})`,
    description: `Automated simulation run for scenario ${scenarioMeta.key} in ${chatMode} mode.`,
    chatMode,
    scenarioType: scenarioMeta.key,
    disruptionType: scenarioMeta.disruptionType,
    isDemo: false,
    config,
  });
  const experiment = expRes.data.data;

  await adminClient.http.post(`/experiments/${experiment.id}/start`);

  const consultRes = await adminClient.http.post('/consultations/direct', {
    doctorId,
    patientId,
    chatMode,
    experimentId: experiment.id,
    chiefComplaint: `Simulasi Skenario: ${scenarioMeta.name}`,
  });

  const consultation = consultRes.data.data;
  const conversationId = consultation.conversation.id;

  return { experiment, consultation, conversationId };
}

async function runSingleScenario({
  scenarioNumber,
  chatMode,
  apiBaseUrl,
  wsBaseUrl,
  credentials,
  options = {},
}) {
  const totalMessages = options.totalMessages || 6;
  const intervalMs = options.intervalMs || 150;
  const offlineDurationMs = options.offlineDurationMs || 1500;
  const scenarioMeta = SCENARIO_META[scenarioNumber];

  const admin = new SimulatedUserClient({
    apiBaseUrl,
    wsBaseUrl,
    email: credentials.admin.email,
    password: credentials.admin.password,
    deviceId: 'sim-admin',
    chatMode,
  });
  await admin.login();

  const doctor = new SimulatedUserClient({
    apiBaseUrl,
    wsBaseUrl,
    email: credentials.doctor.email,
    password: credentials.doctor.password,
    deviceId: `sim-doctor-${chatMode}`,
    chatMode,
  });
  const docUser = await doctor.login();

  const patient = new SimulatedUserClient({
    apiBaseUrl,
    wsBaseUrl,
    email: credentials.patient.email,
    password: credentials.patient.password,
    deviceId: `sim-patient-dev1-${chatMode}`,
    chatMode,
  });
  const patUser = await patient.login();

  let patientDevice2 = null;

  const { experiment, conversationId } = await setupExperimentAndConsultation(admin, {
    chatMode,
    scenarioMeta,
    doctorId: docUser.id,
    patientId: patUser.id,
    config: { totalMessages, intervalMs, offlineDurationMs },
  });

  await doctor.connectToConversation(conversationId);
  await patient.connectToConversation(conversationId);

  try {
    if (scenarioNumber === 1) {
      // Two-way alternating messages
      for (let i = 1; i <= totalMessages; i += 1) {
        const sender = i % 2 === 1 ? patient : doctor;
        await sender.sendMessage(`[S1-${chatMode}] Pesan bolak-balik #${i}`);
        await sleep(intervalMs);
      }
    } else if (scenarioNumber === 2) {
      // Rapid consecutive messages
      for (let i = 1; i <= totalMessages; i += 1) {
        await doctor.sendMessage(`[S2-${chatMode}] Rapid burst #${i}`);
        await sleep(Math.max(20, Math.floor(intervalMs / 3)));
      }
    } else if (scenarioNumber === 3) {
      // One account on two devices
      patientDevice2 = new SimulatedUserClient({
        apiBaseUrl,
        wsBaseUrl,
        email: credentials.patient.email,
        password: credentials.patient.password,
        deviceId: `sim-patient-dev2-${chatMode}`,
        chatMode,
      });
      await patientDevice2.login();
      await patientDevice2.connectToConversation(conversationId);

      for (let i = 1; i <= totalMessages; i += 1) {
        await doctor.sendMessage(`[S3-${chatMode}] Multi-device pesan #${i}`);
        await sleep(intervalMs);
      }
      await sleep(300);
    } else if (scenarioNumber === 4) {
      // Client offline recovery
      await doctor.sendMessage(`[S4-${chatMode}] Pesan sebelum pasien offline`);
      await sleep(200);

      await admin.http.post(`/experiments/${experiment.id}/disruption`, {
        disruptionType: 'client_offline',
        conversationId,
        eventType: 'connection_disconnected',
      });
      patient.disconnect();
      await sleep(300);

      const missedCount = Math.max(2, Math.floor(totalMessages / 2));
      for (let i = 1; i <= missedCount; i += 1) {
        await doctor.sendMessage(`[S4-${chatMode}] Pesan saat pasien offline #${i}`);
        await sleep(intervalMs);
      }

      await sleep(offlineDurationMs);
      await patient.reconnect();
      await sleep(300);
      await doctor.sendMessage(`[S4-${chatMode}] Pesan setelah pasien reconnect`);
    } else if (scenarioNumber === 5) {
      // WebSocket disconnect & duplicate UUID retry
      const retryUuid = uuidv4();
      await patient.sendMessage(`[S5-${chatMode}] Pesan uji idempotensi UUID`, retryUuid);
      await sleep(150);

      await admin.http.post(`/experiments/${experiment.id}/disruption`, {
        disruptionType: 'ws_disconnect',
        conversationId,
        eventType: 'connection_disconnected',
      });
      patient.disconnect();
      await sleep(400);
      await patient.reconnect();

      // Re-send same UUID to verify zero duplicate creation
      await patient.sendMessage(`[S5-${chatMode}] Pesan uji idempotensi UUID`, retryUuid);
      await doctor.sendMessage(`[S5-${chatMode}] Konfirmasi pasca disconnect`);
    } else if (scenarioNumber === 6) {
      // Server restart simulation
      await doctor.sendMessage(`[S6-${chatMode}] Pesan sebelum server restart #1`);
      await sleep(200);

      await admin.http.post(`/experiments/${experiment.id}/disruption`, {
        disruptionType: 'server_restart',
        conversationId,
        eventType: 'server_restarted',
      });

      if (options.restartCommand) {
        execSync(options.restartCommand, { stdio: 'inherit' });
      } else {
        // Simulates restart interruption by dropping connections and letting WS recover
        patient.disconnect();
        doctor.disconnect();
        await sleep(offlineDurationMs);
        await doctor.reconnect();
        await patient.reconnect();
      }

      await doctor.sendMessage(`[S6-${chatMode}] Pesan setelah server restart #2`);
    } else if (scenarioNumber === 7) {
      // Repeated connection failures
      for (let cycle = 1; cycle <= 3; cycle += 1) {
        await admin.http.post(`/experiments/${experiment.id}/disruption`, {
          disruptionType: 'repeated_disconnect',
          conversationId,
          eventType: 'connection_disconnected',
        });
        patient.disconnect();
        await sleep(250);
        await doctor.sendMessage(`[S7-${chatMode}] Pesan gangguan berulang siklus ${cycle}`);
        await sleep(300);
        await patient.reconnect();
        await sleep(250);
      }
    }

    await sleep(500);
    await admin.http.post(`/experiments/${experiment.id}/complete`, { status: 'completed' });

    const detailRes = await admin.http.get(`/experiments/${experiment.id}`);
    return {
      scenarioNumber,
      scenarioKey: scenarioMeta.key,
      scenarioName: scenarioMeta.name,
      chatMode,
      experimentId: experiment.id,
      conversationId,
      patientReceivedCount: patient.getOrderedMessages().length,
      patientDevice2ReceivedCount: patientDevice2 ? patientDevice2.getOrderedMessages().length : null,
      metrics: detailRes.data.data.metrics,
    };
  } finally {
    doctor.close();
    patient.close();
    if (patientDevice2) patientDevice2.close();
  }
}

module.exports = {
  SCENARIO_META,
  runSingleScenario,
};
