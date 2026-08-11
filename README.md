# Rock Paper Scissors Helper

A simple real-time helper for tracking recent rounds and suggesting the next move to play.

## How to use

1. Open `index.html` in a browser, or serve the folder with a small web server.
2. Log each round with your move and the opponent's move.
3. Watch the recommendation update in real time.

## Run locally

From this folder:

```bash
python -m http.server 8000
```

Then open:

http://localhost:8000

## Strategy notes

The helper uses a more mathematical, research-inspired predictor rather than a single magic formula. The game-theoretic optimum is to play uniformly at random, but people are not random; they often show recognizable patterns such as:

- frequency bias: a move that has appeared often is likely to appear again
- transition bias: the next move often depends on the previous move
- conditional response: many players follow win-stay / lose-shift behavior

The model blends those signals into a probability estimate for the opponent's next move and then recommends the counter move with a confidence score. This is still a practical helper, not a perfect solver, but it is much closer to how real human behavior is modeled in RPS research.
