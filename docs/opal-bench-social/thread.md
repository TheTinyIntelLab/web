# Introducing Opal-Bench

## Post 1

```text
Introducing Opal-Bench.

Say you've measured how two genes affect cell growth, one at a time. Can you predict what happens when you perturb both together?

We built a benchmark to test that in held-out labs.

https://thetinyintelligencelab.vercel.app/blog/opal-bench

1/8
```

## Post 2

Attach [benchmark-overview.png](benchmark-overview.png).

```text
The test gives each method single-gene growth measurements from a lab it hasn't trained on.

Depending on the track, it also gets 0, 5, 10, 20 or 50 measured gene pairs from that lab. Every method gets the same draw. We score the pairs it didn't get to see.

2/8
```

## Post 3

Attach [zero-pair-results.png](zero-pair-results.png).

```text
What happens when you give the models zero measured pairs?

On the locked test, every learner we tested had higher error than MID. That baseline averages two rules, one that adds the single-gene scores and one that takes the smaller score.

3/8
```

## Post 4

Attach [leaderboard.png](leaderboard.png).

```text
At 20 measured pairs, NET_MLP and NET_ATT finish almost level on the locked test. Their rank intervals overlap too.

Pick a track and change the budget to see the rest.

https://thetinyintelligencelab.vercel.app/opal-bench

4/8
```

## Post 5

Attach [fresh-screen.png](fresh-screen.png).

```text
The singles-only ridge beat MID on the public locked test with 20 measured pairs.

We gave it 20 pairs again on SHEN26, a fresh screen. This time its error was 4.6% higher than MID's.

5/8
```

## Post 6

Attach [supplemental-metrics.png](supplemental-metrics.png).

```text
What can you check beyond average error?

- How the model handles unseen genes
- Whether it finds the top 5% of synergistic and buffering hits
- How often its 90% prediction intervals cover the measured values

The leaderboard also reports peak RAM and CPU time.

6/8
```

## Post 7

Attach [dataset-coverage.png](dataset-coverage.png).

```text
The public dataset has 334,669 gene pairs from 17 labs. SHEN26 adds 1,530 rows across HCT116 and GM12878.

Each source keeps its own licence. The repo lists the terms for each one.

https://huggingface.co/datasets/TheTinyIntelLab/opal-bench

7/8
```

## Post 8

```text
Want to try your method? The GitHub release has the CPU scorer and the submission instructions.

Open a PR and GitHub Actions scores it after review. There's also a protocol for freezing an entry before a future screen goes public.

https://github.com/TheTinyIntelLab/opal-bench/releases/tag/v1.1.0

8/8
```
