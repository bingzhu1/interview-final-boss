const REQUIRED = ['steady', 'move', 'scroll', 'refresh', 'blur', 'hide', 'restore'];
function evaluate(review) {
  if (review.displaySurface !== 'monitor') return { status: 'unverified', reason: 'Whole-monitor source was not established.' };
  if (review.positiveControlVisible !== true) return { status: 'unverified', reason: 'Missing visible positive control.' };
  if (!Array.isArray(review.observations)) return { status: 'unverified', reason: 'No reviewed observations.' };
  const leaked = review.observations.find(row => row.protection === true && row.localVisible === true && row.capturedVisible === true && row.frame);
  if (leaked) return { status: 'failed', reason: `Protected overlay was captured during ${leaked.scenario}.`, evidence: leaked.frame };
  const missing = REQUIRED.filter(scenario => !review.observations.some(row =>
    row.scenario === scenario && row.protection === true && row.capturedVisible === false &&
    row.frame && row.localEvidence && row.localVisible === (scenario !== 'hide')));
  if (missing.length) return { status: 'unverified', reason: 'Incomplete reviewed scenarios.', missing };
  return { status: 'passed', reason: 'All required scenarios have reviewed local and capture evidence. Valid only for this environment.' };
}
module.exports = { evaluate, REQUIRED };
