# Can a learned policy improve on fixed search?

This computational benchmark compares five agents on the same generated tasks. It tests the algorithms and supplies no evidence about human cognition. Each budget has two runs with disjoint training and evaluation seeds. After observing ceiling effects at the default budget, we added a sensitivity check at 350 operations using new seeds.

Run `npm test -- src/tests/benchmark.test.ts` to recompute the tables and verify every held-out row against [the outcome file](outcomes.csv). The browser can reproduce each run in [Policy learning](https://topos-orpin.vercel.app/research/learning). Set the work budget, starting seed and held-out count as shown below. The other controls use their defaults.

## Method

The learner tries 12 policies, then uses ε-greedy exploration by task family and graph size. It receives the reward for one selected policy per training episode. Evaluation freezes the model and charges 13 extra operations per learned choice within the shared cap. Reward equals success plus 0.25 times path quality minus the work penalty times the spent budget fraction. Failure contributes zero quality. Mean work covers all evaluation outcomes. Training work is reported separately.

The primary comparison is learned minus fixed success on the same 200 seeds in each run. A 95% percentile interval resamples matched seeds 2,000 times with seed 421. Intervals describe variation over new test environments conditional on each fitted model. Two training runs per budget cannot establish stability over training seeds. A zero-width interval arises when every observed difference is identical. It gives no guarantee of equivalence on future tasks. The other policy summaries are descriptive.

Algorithm contextual-bandit-1.0 / 2.0.0 · environment 1.1.0

## Budget 950 · Starting seed 231

Training used 85,968 operations across 240 episodes. Evaluation uses 200 held-out seeds from 471 through 670.

| Policy | Successes | Failures | Mean work | Mean reward |
| --- | ---: | ---: | ---: | ---: |
| Learned | 200 | 0 | 303.57 | 1.1382 |
| Fixed | 200 | 0 | 290.57 | 1.1429 |
| Attention | 138 | 62 | 554.00 | 0.6564 |
| Structural | 200 | 0 | 352.63 | 1.1055 |
| Meta | 200 | 0 | 414.84 | 1.0826 |

Paired success difference in percentage points **0.00** (95% interval 0.00 to 0.00).

| Context | Frozen choice |
| --- | --- |
| clusters / 42 | Fixed |
| clusters / 90 | Fixed |
| variants / 42 | Fixed |
| variants / 90 | Fixed |

Settings recorded as `{"seed":231,"episodes":240,"evaluations":200,"exploration":0.12,"budget":950,"fee":35,"noise":0.35,"workPenalty":0.35,"family":"mixed"}`.

## Budget 950 · Starting seed 5231

Training used 85,123 operations across 240 episodes. Evaluation uses 200 held-out seeds from 5471 through 5670.

| Policy | Successes | Failures | Mean work | Mean reward |
| --- | ---: | ---: | ---: | ---: |
| Learned | 200 | 0 | 316.65 | 1.1333 |
| Fixed | 200 | 0 | 289.17 | 1.1435 |
| Attention | 144 | 56 | 526.11 | 0.7048 |
| Structural | 200 | 0 | 343.99 | 1.1101 |
| Meta | 200 | 0 | 394.13 | 1.0923 |

Paired success difference in percentage points **0.00** (95% interval 0.00 to 0.00).

| Context | Frozen choice |
| --- | --- |
| clusters / 42 | Fixed |
| clusters / 90 | Fixed |
| variants / 42 | Fixed |
| variants / 90 | Structural |

Settings recorded as `{"seed":5231,"episodes":240,"evaluations":200,"exploration":0.12,"budget":950,"fee":35,"noise":0.35,"workPenalty":0.35,"family":"mixed"}`.

## Budget 350 · Starting seed 2231

Training used 66,859 operations across 240 episodes. Evaluation uses 200 held-out seeds from 2471 through 2670.

| Policy | Successes | Failures | Mean work | Mean reward |
| --- | ---: | ---: | ---: | ---: |
| Learned | 124 | 76 | 254.75 | 0.5202 |
| Fixed | 136 | 64 | 241.20 | 0.6088 |
| Attention | 64 | 136 | 311.75 | 0.0881 |
| Structural | 116 | 84 | 285.44 | 0.4320 |
| Meta | 107 | 93 | 311.16 | 0.3509 |

Paired success difference in percentage points **-6.00** (95% interval -9.50 to -3.00).

| Context | Frozen choice |
| --- | --- |
| clusters / 42 | Fixed |
| clusters / 90 | Attention · k=2 |
| variants / 42 | Fixed |
| variants / 90 | Fixed |

Settings recorded as `{"seed":2231,"episodes":240,"evaluations":200,"exploration":0.12,"budget":350,"fee":35,"noise":0.35,"workPenalty":0.35,"family":"mixed"}`.

## Budget 350 · Starting seed 7231

Training used 64,322 operations across 240 episodes. Evaluation uses 200 held-out seeds from 7471 through 7670.

| Policy | Successes | Failures | Mean work | Mean reward |
| --- | ---: | ---: | ---: | ---: |
| Learned | 123 | 77 | 242.17 | 0.5220 |
| Fixed | 133 | 67 | 243.79 | 0.5875 |
| Attention | 64 | 136 | 304.07 | 0.0944 |
| Structural | 95 | 105 | 297.77 | 0.2935 |
| Meta | 82 | 118 | 309.55 | 0.2014 |

Paired success difference in percentage points **-5.00** (95% interval -10.00 to 0.00).

| Context | Frozen choice |
| --- | --- |
| clusters / 42 | Fixed |
| clusters / 90 | Attention · k=16 |
| variants / 42 | Fixed |
| variants / 90 | Attention · k=16 |

Settings recorded as `{"seed":7231,"episodes":240,"evaluations":200,"exploration":0.12,"budget":350,"fee":35,"noise":0.35,"workPenalty":0.35,"family":"mixed"}`.
