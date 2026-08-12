import {
  analyzeAccumulationDistributionTrajectory,
  ACCUMULATION_DISTRIBUTION_TARGET,
} from "../src/lib/finance";

function assertEqual<T>(actual: T, expected: T, message: string) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${expected}, received ${actual}`);
  }
}

const accumulation = analyzeAccumulationDistributionTrajectory({
  investedCapital: 100000,
});

assertEqual(
  ACCUMULATION_DISTRIBUTION_TARGET,
  450000,
  "the possible trajectory uses a US$450K accumulation milestone",
);
assertEqual(
  accumulation.phase,
  "accumulation",
  "capital below the milestone stays in accumulation",
);
assertEqual(
  accumulation.distanceToTarget,
  350000,
  "accumulation exposes the remaining invested capital",
);
assertEqual(
  accumulation.scenarioBase,
  450000,
  "the locked trajectory previews distribution at the milestone",
);
assertEqual(
  accumulation.allocations[0]?.amount,
  270000,
  "60% of the milestone is allocated to distribution ETFs",
);
assertEqual(
  accumulation.allocations[1]?.amount,
  67500,
  "15% of the milestone is allocated to other investments",
);
assertEqual(
  accumulation.allocations[2]?.amount,
  112500,
  "25% of the milestone is allocated to real estate",
);
assertEqual(
  accumulation.annualIncome,
  22500,
  "a 5% scenario at US$450K produces US$22.5K annual income",
);
assertEqual(
  accumulation.monthlyIncome,
  1875,
  "annual scenario income is converted to a monthly equivalent",
);

const distribution = analyzeAccumulationDistributionTrajectory({
  investedCapital: 600000,
  annualYieldPercent: 4,
});

assertEqual(
  distribution.phase,
  "distribution",
  "capital at or above the milestone enters distribution",
);
assertEqual(
  distribution.scenarioBase,
  600000,
  "distribution uses current invested capital after the milestone",
);
assertEqual(
  distribution.annualIncome,
  24000,
  "the editable yield applies to the current distribution base",
);
assertEqual(
  distribution.progressPercent,
  100,
  "trajectory progress is capped at 100%",
);

const cappedYield = analyzeAccumulationDistributionTrajectory({
  investedCapital: -10,
  annualYieldPercent: 150,
});

assertEqual(
  cappedYield.currentInvestedCapital,
  0,
  "negative invested capital is normalized to zero",
);
assertEqual(
  cappedYield.annualYieldPercent,
  100,
  "the simulated yield is capped at 100%",
);
