const MOVES = ["rock", "paper", "scissors"];
const COUNTER = {
  rock: "paper",
  paper: "scissors",
  scissors: "rock",
};

const BEATS = {
  rock: "scissors",
  paper: "rock",
  scissors: "paper",
};

const MAX_HISTORY = 12;

const state = {
  rounds: [],
};

const els = {
  yourMove: document.getElementById("yourMove"),
  oppMove: document.getElementById("oppMove"),
  addRoundBtn: document.getElementById("addRoundBtn"),
  quickWinBtn: document.getElementById("quickWinBtn"),
  quickLossBtn: document.getElementById("quickLossBtn"),
  quickDrawBtn: document.getElementById("quickDrawBtn"),
  clearHistoryBtn: document.getElementById("clearHistoryBtn"),
  historyTable: document.getElementById("historyTable"),
  recommendedMove: document.getElementById("recommendedMove"),
  confidence: document.getElementById("confidence"),
  reasonText: document.getElementById("reasonText"),
};

function getRoundResult(yourMove, oppMove) {
  if (yourMove === oppMove) return "draw";
  if (BEATS[yourMove] === oppMove) return "win";
  return "loss";
}

function addRound(round) {
  state.rounds.push(round);
  render();
}

function submitManualRound() {
  const yourMove = els.yourMove.value;
  const oppMove = els.oppMove.value;

  addRound({
    yourMove,
    oppMove,
    result: getRoundResult(yourMove, oppMove),
  });
}

function getCurrentSuggestedMove() {
  return getPredictionSummary().move;
}

function buildSuggestedRound(result) {
  const yourMove = getCurrentSuggestedMove();

  if (result === "draw") {
    return {
      yourMove,
      oppMove: yourMove,
      result: "draw",
    };
  }

  if (result === "loss") {
    return {
      yourMove,
      oppMove: COUNTER[yourMove],
      result: "loss",
    };
  }

  return {
    yourMove,
    oppMove: BEATS[yourMove],
    result: "win",
  };
}

function seedQuickWinRound() {
  const round = buildSuggestedRound("win");
  addRound(round);
  els.yourMove.value = round.yourMove;
  els.oppMove.value = round.oppMove;
}

function logSuggestedRound(result) {
  const round = buildSuggestedRound(result);
  addRound(round);
  els.yourMove.value = round.yourMove;
  els.oppMove.value = round.oppMove;
}

function normalizeScores(scores, prior = 0.5) {
  const total = Object.values(scores).reduce((sum, value) => sum + value, 0) + prior * MOVES.length;

  if (total === 0) {
    return {
      rock: 1 / 3,
      paper: 1 / 3,
      scissors: 1 / 3,
    };
  }

  return {
    rock: (scores.rock + prior) / total,
    paper: (scores.paper + prior) / total,
    scissors: (scores.scissors + prior) / total,
  };
}

function getStateKey(sequence) {
  return sequence.join(":");
}

function getMarkovWeights(recentMoves) {
  const weights = {
    rock: 0,
    paper: 0,
    scissors: 0,
  };

  const orderConfigs = [
    { order: 1, multiplier: 2.2 },
    { order: 2, multiplier: 3.4 },
    { order: 3, multiplier: 4.8 },
  ];

  for (const { order, multiplier } of orderConfigs) {
    if (recentMoves.length <= order) {
      continue;
    }

    const transitionMap = new Map();

    for (let index = order; index < recentMoves.length; index += 1) {
      const state = recentMoves.slice(index - order, index);
      const stateKey = getStateKey(state);
      const nextMove = recentMoves[index];

      if (!transitionMap.has(stateKey)) {
        transitionMap.set(stateKey, { rock: 0, paper: 0, scissors: 0 });
      }

      transitionMap.get(stateKey)[nextMove] += 1;
    }

    const currentState = recentMoves.slice(-order);
    const currentStateKey = getStateKey(currentState);
    const counts = transitionMap.get(currentStateKey) || { rock: 1, paper: 1, scissors: 1 };
    const total = Object.values(counts).reduce((sum, value) => sum + value, 0);

    for (const move of MOVES) {
      const probability = total > 0 ? counts[move] / total : 1 / 3;
      weights[move] += multiplier * probability;
    }
  }

  return weights;
}

function analyzeOpponentHistory(rounds) {
  if (rounds.length === 0) {
    return {
      predictedMove: "paper",
      recommendedMove: "scissors",
      confidence: 0,
      reason: "Start logging rounds to get a prediction.",
      probabilities: {
        rock: 1 / 3,
        paper: 1 / 3,
        scissors: 1 / 3,
      },
    };
  }

  const recent = rounds.slice(-MAX_HISTORY);
  const relevantMoves = recent.map((round) => round.oppMove);
  const markovWeights = getMarkovWeights(relevantMoves);

  const frequencies = {
    rock: 0,
    paper: 0,
    scissors: 0,
  };

  const transitions = {
    rock: { rock: 0, paper: 0, scissors: 0 },
    paper: { rock: 0, paper: 0, scissors: 0 },
    scissors: { rock: 0, paper: 0, scissors: 0 },
  };

  const sequenceBias = {
    rock: 0,
    paper: 0,
    scissors: 0,
  };

  const resultBias = {
    rock: 0,
    paper: 0,
    scissors: 0,
  };

  recent.forEach((round, index) => {
    const move = round.oppMove;
    frequencies[move] += 1;

    if (index > 0) {
      const previousMove = recent[index - 1].oppMove;
      transitions[previousMove][move] += 1;
    }

    if (index >= 2) {
      const sequence = recent.slice(Math.max(0, index - 2), index + 1).map((item) => item.oppMove);
      const [first, second, third] = sequence;

      if (first === second && second === third) {
        sequenceBias[third] += 2.5;
      }

      if (first === third && second !== first) {
        sequenceBias[second] += 1.5;
      }

      if (second === third && first !== second) {
        sequenceBias[third] += 1;
      }
    }
  });

  const lastRound = recent[recent.length - 1];
  const lastMove = lastRound.oppMove;

  if (lastRound.result === "loss") {
    resultBias[lastMove] += 3.5;
  } else if (lastRound.result === "win") {
    resultBias[COUNTER[lastRound.yourMove]] += 3.5;
  } else {
    resultBias[lastMove] += 1.25;
  }

  if (recent.length >= 2) {
    const previousMove = recent[recent.length - 2].oppMove;
    for (const move of MOVES) {
      resultBias[move] += 0.8 * transitions[previousMove][move];
    }
  }

  const weightedScores = {
    rock: frequencies.rock * 1.6 + resultBias.rock + sequenceBias.rock + markovWeights.rock,
    paper: frequencies.paper * 1.6 + resultBias.paper + sequenceBias.paper + markovWeights.paper,
    scissors: frequencies.scissors * 1.6 + resultBias.scissors + sequenceBias.scissors + markovWeights.scissors,
  };

  if (recent.length >= 2) {
    const previousMove = recent[recent.length - 2].oppMove;
    for (const move of MOVES) {
      weightedScores[move] += 1.4 * transitions[previousMove][move];
    }
  }

  const probabilities = normalizeScores(weightedScores, 0.5);
  const predictedMove = MOVES.reduce((bestMove, move) => {
    if (probabilities[move] > probabilities[bestMove]) {
      return move;
    }
    return bestMove;
  }, "rock");

  const recommendedMove = COUNTER[predictedMove];
  const orderedMoves = MOVES.slice().sort((a, b) => probabilities[b] - probabilities[a]);
  const topMove = orderedMoves[0];
  const secondMove = orderedMoves[1];
  const margin = probabilities[topMove] - probabilities[secondMove];
  const shortMatchBoost = recent.length <= 3 ? 12 + (3 - recent.length) * 6 : 0;
  const confidence = Math.min(
    95,
    Math.max(52, Math.round(probabilities[predictedMove] * 100 + margin * 100 + shortMatchBoost))
  );

  const reasoning = [
    recent.length >= 5
      ? "The recent sample is large enough to matter."
      : "The sample is still short, so the model stays cautious.",
    `Markov transition analysis points most strongly to ${predictedMove}.`,
    lastRound.result === "loss"
      ? `The last round was a loss, which often means the opponent repeats their winning move: ${lastMove}.`
      : lastRound.result === "win"
      ? `The last win suggests a counter-shift toward ${COUNTER[lastRound.yourMove]} to beat your last move.`
      : `A draw or continuation tendency suggests a repeat of ${lastMove} is still likely.`,
  ].join(" ");

  return {
    predictedMove,
    recommendedMove,
    confidence,
    reason: `${reasoning} Counter that with ${recommendedMove}.`,
    probabilities,
  };
}

function getPredictionSummary() {
  const analysis = analyzeOpponentHistory(state.rounds);

  return {
    move: analysis.recommendedMove,
    confidence: `${analysis.confidence}%`,
    reason: analysis.reason,
  };
}

function renderHistory() {
  if (state.rounds.length === 0) {
    els.historyTable.innerHTML = `
      <tr>
        <td colspan="4" class="empty-state">No rounds logged yet.</td>
      </tr>
    `;
    return;
  }

  els.historyTable.innerHTML = state.rounds
    .slice()
    .reverse()
    .map((round, index) => {
      const rowNumber = state.rounds.length - index;
      const resultClass = `result-${round.result}`;
      return `
        <tr>
          <td>${rowNumber}</td>
          <td>${round.yourMove}</td>
          <td>${round.oppMove}</td>
          <td class="${resultClass}">${round.result}</td>
        </tr>
      `;
    })
    .join("");
}

function render() {
  const prediction = getPredictionSummary();
  els.recommendedMove.textContent = prediction.move;
  els.confidence.textContent = prediction.confidence;
  els.reasonText.textContent = prediction.reason;
  renderHistory();
}

els.addRoundBtn.addEventListener("click", submitManualRound);
els.quickWinBtn.addEventListener("click", () => logSuggestedRound("win"));
els.quickLossBtn.addEventListener("click", () => logSuggestedRound("loss"));
els.quickDrawBtn.addEventListener("click", () => logSuggestedRound("draw"));
els.clearHistoryBtn.addEventListener("click", () => {
  state.rounds = [];
  render();
});

render();
