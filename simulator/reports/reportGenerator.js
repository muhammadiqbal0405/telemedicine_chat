const fs = require('fs');
const path = require('path');

function saveSimulationReport(results, outputDir = __dirname) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const jsonPath = path.join(outputDir, `simulation-report-${timestamp}.json`);
  const mdPath = path.join(outputDir, `simulation-report-${timestamp}.md`);

  const reportData = {
    generatedAt: new Date().toISOString(),
    totalRuns: results.length,
    results,
  };

  fs.writeFileSync(jsonPath, JSON.stringify(reportData, null, 2), 'utf8');

  const lines = [
    '# Telemedicine Simulation Report',
    `Generated: ${reportData.generatedAt}`,
    '',
    '| Scenario | Mode | Consistency (%) | Unique Sent | Identical | Lost | Violations | Recovery (ms) | Client Msg Count |',
    '|---|---|---:|---:|---:|---:|---:|---:|---:|',
  ];

  for (const r of results) {
    const m = r.metrics;
    lines.push(
      `| ${r.scenarioNumber}. ${r.scenarioName} | ${r.chatMode} | ${m.consistencyPercent}% | ${m.totalUniqueMessagesSent} | ${m.identicalMessagesCount} | ${m.lostMessagesCount} | ${m.sequenceViolations.total} | ${m.recoveryTimeMs ?? 'N/A'} | ${r.patientReceivedCount} |`
    );
  }

  fs.writeFileSync(mdPath, lines.join('\n'), 'utf8');
  return { jsonPath, mdPath };
}

module.exports = { saveSimulationReport };
