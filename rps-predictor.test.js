const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

const code = fs.readFileSync('./app.js', 'utf8');
const documentStub = {
  getElementById: () => ({
    value: 'rock',
    textContent: '',
    innerHTML: '',
    addEventListener: () => {},
  }),
};

const context = { document: documentStub, console };
vm.createContext(context);
vm.runInContext(code, context);

function setHistory(history) {
  const state = vm.runInContext('state', context);
  state.rounds = history;
}

function analyze(history) {
  setHistory(history);
  return vm.runInContext('analyzeOpponentHistory(state.rounds)', context);
}

const repeatedPaper = [
  { yourMove: 'paper', oppMove: 'paper', result: 'draw' },
  { yourMove: 'paper', oppMove: 'paper', result: 'draw' },
  { yourMove: 'scissors', oppMove: 'paper', result: 'win' },
];

const lossShift = [
  { yourMove: 'paper', oppMove: 'rock', result: 'win' },
  { yourMove: 'rock', oppMove: 'paper', result: 'loss' },
  { yourMove: 'scissors', oppMove: 'rock', result: 'win' },
];

const repeatedModel = analyze(repeatedPaper);
assert.strictEqual(repeatedModel.predictedMove, 'paper');
assert.strictEqual(repeatedModel.recommendedMove, 'scissors');
assert(repeatedModel.confidence >= 0 && repeatedModel.confidence <= 100);
assert(/(frequency|transition|win|lose|shift)/i.test(repeatedModel.reason));

const shiftModel = analyze(lossShift);
assert.strictEqual(shiftModel.predictedMove, 'scissors');
assert.strictEqual(shiftModel.recommendedMove, 'rock');
assert(shiftModel.confidence >= 0 && shiftModel.confidence <= 100);

console.log('RPS predictor tests passed');
