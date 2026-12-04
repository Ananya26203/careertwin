import type { DecisionAnalysis, SkillImpacts } from './careerTypes';

const zeroImpacts = (): SkillImpacts => ({
  Analytical: 0,
  Technical: 0,
  'Problem Solving': 0,
  Communication: 0,
  'Career Knowledge': 0,
});

const decisionFeedback: Record<number, Array<Omit<DecisionAnalysis, 'skill_impacts'> & { skill_impacts: Partial<SkillImpacts> }>> = {
  0: [
    { verdict: 'mixed', explanation: 'A quick baseline can test whether the available fields contain a churn signal. Starting before confirming label meaning, prediction timing, and leakage can make that signal misleading.', better_approach: 'First verify what “churn” means, when a prediction would be made, and whether every training feature would truly be available at that moment; then compare a simple baseline.', skill_impacts: { Technical: 2, Analytical: 1, 'Problem Solving': 1 } },
    { verdict: 'strong', explanation: 'You chose to understand the data before optimizing a model. That lets the team find missingness, label timing, leakage, and definition problems that could invalidate a result.', better_approach: 'Write a short data-quality and target-definition checklist, inspect a baseline split by time, and explain any exclusions before training.', skill_impacts: { Analytical: 4, Technical: 2, 'Problem Solving': 4, 'Career Knowledge': 3 } },
    { verdict: 'mixed', explanation: 'An early dashboard can help a product team see scale and ask better questions. By itself, a dashboard does not check whether the churn label or data window is suitable for prediction.', better_approach: 'Pair a small descriptive view with checks for label definition, missing values, and data availability at the intended decision time.', skill_impacts: { Analytical: 2, Communication: 1, 'Problem Solving': 1 } },
    { verdict: 'weak', explanation: 'Reusing a proven model sounds fast, but a model from another setting may use different churn definitions, customer behavior, and feature availability.', better_approach: 'Define the business outcome and inspect this dataset first; only then compare a simple local baseline with any reusable model.', skill_impacts: { 'Career Knowledge': 1, Analytical: -1 } },
  ],
  1: [
    { verdict: 'weak', explanation: 'High overall accuracy can hide the very customers the team is trying to identify. Shipping without checking false negatives and the cost of errors is risky.', better_approach: 'Inspect recall and precision for churners, compare a confusion matrix at realistic thresholds, and agree on the cost of each error before any pilot.', skill_impacts: { Analytical: -2, 'Problem Solving': -1, Communication: -1 } },
    { verdict: 'mixed', explanation: 'More features might help, but adding them before diagnosing missed churners can increase leakage, noise, or complexity without improving the intervention decision.', better_approach: 'First inspect class-level metrics and representative false negatives; add one justified feature at a time and re-evaluate with a held-out split.', skill_impacts: { Technical: 2, Analytical: 1, 'Problem Solving': 1 } },
    { verdict: 'strong', explanation: 'You questioned which errors matter instead of trusting headline accuracy. With imbalanced data, class-level metrics, threshold choice, and intervention cost determine whether the model is useful.', better_approach: 'Review precision, recall, calibration, and representative errors with the business team; select a threshold against a clearly stated intervention capacity and error cost.', skill_impacts: { Analytical: 4, Technical: 2, 'Problem Solving': 3, Communication: 2, 'Career Knowledge': 2 } },
    { verdict: 'weak', explanation: 'Removing customers the model gets wrong would hide failures and bias the evaluation rather than fix the cause of those mistakes.', better_approach: 'Keep the examples, classify their error patterns, and test a targeted change on a separate validation set.', skill_impacts: { Analytical: -2, 'Problem Solving': -2 } },
  ],
  2: [
    { verdict: 'mixed', explanation: 'A threshold can be a practical pilot rule, but automatically acting on every score above 50% skips capacity planning, group checks, and monitoring.', better_approach: 'Begin with a small, human-reviewed pilot. Set intervention capacity, group-level checks, stop conditions, and a rollback owner before automation.', skill_impacts: { Technical: 1, Analytical: 1, 'Problem Solving': 1, 'Career Knowledge': 1 } },
    { verdict: 'strong', explanation: 'A limited, monitored pilot creates a chance to learn while constraining risk. A baseline, group-level checks, and rollback plan make the next decision more accountable.', better_approach: 'State success and harm thresholds, compare outcomes with a baseline, check group-level performance, and assign a person to pause or roll back the pilot.', skill_impacts: { Analytical: 3, Technical: 2, 'Problem Solving': 3, Communication: 2, 'Career Knowledge': 4 } },
    { verdict: 'mixed', explanation: 'Hiding scores may reduce automation bias, but it also makes it harder for support staff to understand, question, and improve the pilot.', better_approach: 'Show calibrated context and limitations to trained reviewers, record their feedback, and keep a human override while monitoring outcomes.', skill_impacts: { Communication: 1, 'Problem Solving': 1, 'Career Knowledge': 1 } },
    { verdict: 'weak', explanation: 'Waiting for perfect prediction is not a usable launch criterion; no model can eliminate every error, and the team learns nothing about real interventions.', better_approach: 'Define acceptable risk and an explicit stop rule, then run a small reversible pilot only if those safeguards are met.', skill_impacts: { Analytical: -1, 'Problem Solving': -1, 'Career Knowledge': 1 } },
  ],
};

export function getDecisionFallback(stage: number, choice: number): DecisionAnalysis {
  const selected = decisionFeedback[stage]?.[choice];
  if (!selected) {
    return {
      verdict: 'mixed',
      explanation: 'This option needs a closer look against the scenario evidence before its trade-offs can be judged.',
      better_approach: 'State the assumption behind your choice, check it against the available data, and make the next step measurable.',
      skill_impacts: zeroImpacts(),
    };
  }
  return { ...selected, skill_impacts: { ...zeroImpacts(), ...selected.skill_impacts } };
}

export function getMissionFallback(answer: string): { good: string; improvement: string } {
  const response = answer.trim().replace(/\s+/g, ' ');
  const firstWords = response.split(' ').slice(0, 9).join(' ');
  const isDetailed = response.length >= 100;
  return {
    good: firstWords ? `You recorded a concrete starting point (“${firstWords}${response.split(' ').length > 9 ? '…' : ''}”), which gives you something specific to reflect on.` : 'You captured a learning note, so your work has a starting point you can revisit.',
    improvement: isDetailed
      ? 'Strengthen it with one specific result you observed and a sentence about how you checked that result.'
      : 'Add one specific result you observed and a sentence about how you checked it; do not claim a pattern you have not verified.',
  };
}
