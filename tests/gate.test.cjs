const { test } = require('node:test');
const assert = require('node:assert/strict');
const { evaluate, REQUIRED } = require('../harness/gate.cjs');

const complete = () => ({ displaySurface: 'monitor', positiveControlVisible: true,
  observations: REQUIRED.map(scenario => ({ scenario, protection: true,
    localVisible: scenario !== 'hide', capturedVisible: false,
    frame: `capture-${scenario}.png`, localEvidence: `local-${scenario}.png` })) });
test('a captured protected and locally visible overlay fails immediately', () => {
  const review = complete(); review.observations[0].capturedVisible = true;
  assert.equal(evaluate(review).status, 'failed');
});
test('a browser tab/window can never establish whole-monitor protection', () => {
  for (const source of ['browser', 'window', undefined]) {
    assert.equal(evaluate({ ...complete(), displaySurface: source }).status, 'unverified');
  }
});
test('no positive control or missing required scenario stays unverified', () => {
  assert.equal(evaluate({ ...complete(), positiveControlVisible: false }).status, 'unverified');
  const review = complete(); review.observations.pop();
  assert.equal(evaluate(review).status, 'unverified');
});
test('flag alone and hidden overlays do not establish protection', () => {
  assert.equal(evaluate({ displaySurface: 'monitor', positiveControlVisible: true }).status, 'unverified');
  const review = complete(); review.observations.forEach(row => row.localVisible = false);
  assert.equal(evaluate(review).status, 'unverified');
});
test('complete reviewed evidence can pass the decision logic, not the physical test', () => {
  assert.equal(evaluate(complete()).status, 'passed');
});
