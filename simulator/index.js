require('dotenv').config();
const { runSingleScenario, SCENARIO_META } = require('./scenarios/runScenarios');
const { saveSimulationReport } = require('./reports/reportGenerator');

function parseArgs(argv) {
  const args = {
    mode: 'hybrid',
    compare: false,
    scenario: 'all',
    totalMessages: 6,
    intervalMs: 150,
    offlineDurationMs: 1200,
    apiBaseUrl: process.env.SIM_API_URL || 'http://localhost:4000/api/v1',
    wsBaseUrl: process.env.SIM_WS_URL || 'http://localhost:4000',
    restartCommand: process.env.SIM_RESTART_CMD || '',
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--mode' && argv[i + 1]) args.mode = argv[++i];
    else if (arg === '--compare') args.compare = true;
    else if (arg === '--scenario' && argv[i + 1]) args.scenario = argv[++i];
    else if (arg === '--messages' && argv[i + 1]) args.totalMessages = Number(argv[++i]);
    else if (arg === '--interval' && argv[i + 1]) args.intervalMs = Number(argv[++i]);
    else if (arg === '--offline-ms' && argv[i + 1]) args.offlineDurationMs = Number(argv[++i]);
    else if (arg === '--api-url' && argv[i + 1]) args.apiBaseUrl = argv[++i];
    else if (arg === '--ws-url' && argv[i + 1]) args.wsBaseUrl = argv[++i];
    else if (arg === '--restart-cmd' && argv[i + 1]) args.restartCommand = argv[++i];
  }

  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const modes = args.compare ? ['hybrid', 'websocket_only'] : [args.mode];
  const scenarioNumbers =
    args.scenario === 'all'
      ? Object.keys(SCENARIO_META).map(Number)
      : [Number(args.scenario)];

  const credentials = {
    admin: {
      email: process.env.SIM_ADMIN_EMAIL || 'admin@telemed-research.local',
      password: process.env.SIM_ADMIN_PASSWORD || 'TelemedResearch!2026',
    },
    doctor: {
      email: process.env.SIM_DOCTOR_EMAIL || 'doctor1@telemed-research.local',
      password: process.env.SIM_DOCTOR_PASSWORD || 'TelemedResearch!2026',
    },
    patient: {
      email: process.env.SIM_PATIENT_EMAIL || 'patient1@telemed-research.local',
      password: process.env.SIM_PATIENT_PASSWORD || 'TelemedResearch!2026',
    },
  };

  console.log('=== Telemedicine Simulation Client ===');
  console.log(`API: ${args.apiBaseUrl} | WS: ${args.wsBaseUrl}`);
  console.log(`Modes: ${modes.join(', ')} | Scenarios: ${scenarioNumbers.join(', ')}`);

  const results = [];
  for (const mode of modes) {
    for (const num of scenarioNumbers) {
      console.log(`\nRunning Scenario ${num} (${SCENARIO_META[num].key}) in mode [${mode}]...`);
      const res = await runSingleScenario({
        scenarioNumber: num,
        chatMode: mode,
        apiBaseUrl: args.apiBaseUrl,
        wsBaseUrl: args.wsBaseUrl,
        credentials,
        options: {
          totalMessages: args.totalMessages,
          intervalMs: args.intervalMs,
          offlineDurationMs: args.offlineDurationMs,
          restartCommand: args.restartCommand,
        },
      });
      console.log(
        ` -> Consistency: ${res.metrics.consistencyPercent}% | Sent: ${res.metrics.totalUniqueMessagesSent} | ClientReceived: ${res.patientReceivedCount} | Recovery: ${res.metrics.recoveryTimeMs ?? 'N/A'} ms`
      );
      results.push(res);
    }
  }

  const saved = saveSimulationReport(results);
  console.log('\nSimulation Reports Generated:');
  console.log(`- JSON: ${saved.jsonPath}`);
  console.log(`- Markdown: ${saved.mdPath}`);
}

main().catch((err) => {
  console.error('Simulation failed:', err.response?.data || err.message);
  process.exit(1);
});
