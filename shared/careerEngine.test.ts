import { describe, expect, it } from 'vitest';
import {
  applyActivity,
  calculateReadiness,
  careers,
  createDemo,
  getDNA,
  getGaps,
  getReadinessBreakdown,
  opportunities,
  projectTrajectory,
  roadmap,
  simulationStages,
} from './careerEngine';
import type { Activity } from './careerTypes';
import { getDecisionFallback } from './simulationLearning';

describe('CareerTwin domain engine', () => {
  it('starts the demo at an explainable 67% with the specified profile, skills, and projects', () => {
    const state = createDemo();
    expect(state.profile.name).toBe('Ananya Ray');
    expect(state.profile.target).toBe('AI/ML Engineer');
    expect(state.profile.dailyHours).toBe(2);
    expect(state.skills.map(({ name, score }) => [name, score])).toEqual([
      ['Python', 78], ['C', 70], ['Problem Solving', 71], ['Mathematics', 42],
      ['Machine Learning', 36], ['Communication', 59], ['HTML', 65],
    ]);
    expect(state.projects.map((project) => project.name)).toEqual([
      'Student Management System', 'Basic Python Data Analysis',
    ]);
    expect(calculateReadiness(state)).toBe(67);
    expect(getReadinessBreakdown(state).score).toBe(calculateReadiness(state));
    expect(getReadinessBreakdown(state).groups.map(group => [group.label, group.weight])).toEqual([
      ['Skills', 30], ['Projects', 20], ['Evidence', 35], ['Simulations', 15],
    ]);
    expect(getReadinessBreakdown(state).groups.reduce((sum, group) => sum + group.weight, 0)).toBe(100);
    expect(getDNA(state)).toHaveLength(10);
    expect(getDNA(state).every((indicator) => indicator.explanation.length > 20)).toBe(true);
    expect(state.evidence.some((item) => item.status === 'Assessment-based')).toBe(true);
    expect(state.evidence.some((item) => item.status === 'Self-reported')).toBe(true);
    expect(state.evidence.some((item) => item.status === 'Activity-based')).toBe(true);
    expect(state.evidence.some((item) => String(item.status) === 'Verified')).toBe(false);
  });

  it('prioritizes the expected AI/ML gaps without recommending demonstrated core skills', () => {
    const gaps = getGaps(createDemo());
    expect(gaps.slice(0, 3).map((gap) => gap.name)).toEqual([
      'Statistics', 'Machine Learning Fundamentals', 'Build an ML Project',
    ]);
    expect(gaps.some((gap) => ['Python', 'C', 'Problem Solving'].includes(gap.name))).toBe(false);
    expect(gaps[0].importance).toBeGreaterThan(gaps[1].importance);
  });

  it('applies ordinary activities immutably and grants XP only once per activity id', () => {
    const original = createDemo();
    const beforeReadiness = calculateReadiness(original);
    const activity: Activity = {
      id: 'mission-csv-check', kind: 'mission', title: 'Inspect a customer CSV',
      skills: ['Python', 'Data Analysis'],
    };
    const updated = applyActivity(original, activity);
    expect(updated).not.toBe(original);
    expect(original.completed).not.toContain(activity.id);
    expect(updated.xp).toBe(original.xp + 10);
    expect(updated.completed).toContain(activity.id);
    expect(updated.history.at(-1)?.reason).toContain('readiness');
    expect(updated.evidence.some((item) => item.sourceId === activity.id && item.status === 'Activity-based')).toBe(true);
    expect(calculateReadiness(updated)).toBeGreaterThan(beforeReadiness);
    expect(applyActivity(updated, activity)).toBe(updated);
    expect(applyActivity(updated, activity).xp).toBe(updated.xp);
  });

  it('replaces a simulation choice and its score/XP delta instead of stacking retries', () => {
    const original = createDemo();
    const before = calculateReadiness(original);
    const lowerChoice: Activity = {
      id: 'churn-stage-one', kind: 'simulation', stage: 0, choice: 0,
      title: simulationStages[0].title, skills: ['Machine Learning', 'Problem Solving', 'Data Analysis'],
    };
    const firstDecision = applyActivity(original, lowerChoice);
    expect(firstDecision.simulationResults).toHaveLength(1);
    expect(firstDecision.simulationResults[0].choice).toBe(0);
    expect(firstDecision.xp).toBe(original.xp + 20);
    expect(calculateReadiness(firstDecision)).toBeGreaterThanOrEqual(before);
    expect(applyActivity(firstDecision, lowerChoice)).toBe(firstDecision);

    const improvedChoice: Activity = { ...lowerChoice, id: 'different-ui-id', choice: 1 };
    const revised = applyActivity(firstDecision, improvedChoice);
    expect(revised.simulationResults).toHaveLength(1);
    expect(revised.simulationResults[0].choice).toBe(1);
    expect(revised.xp).toBe(original.xp + 20);
    expect(calculateReadiness(revised)).not.toBe(calculateReadiness(firstDecision));
    expect(revised.evidence.filter((item) => item.sourceId === 'simulation-stage-0')).toHaveLength(1);
    expect(revised.completed.filter((id) => id === 'simulation-stage-0')).toHaveLength(1);
    expect(revised.history.filter((event) => event.id === 'simulation-stage-0-latest')).toHaveLength(1);
    let repeated = revised;
    for (let i = 0; i < 10; i++) {
      repeated = applyActivity(repeated, lowerChoice);
      repeated = applyActivity(repeated, improvedChoice);
    }
    expect(repeated.xp).toBe(revised.xp);
    expect(calculateReadiness(repeated)).toBe(calculateReadiness(revised));
  });

  it('applies persisted AI skill impacts to readiness and DNA, replacing a same-choice retry', () => {
    const original = createDemo();
    const fallback = getDecisionFallback(0, simulationStages[0].best);
    const activity: Activity = {
      id: 'simulation-stage-0', kind: 'simulation', stage: 0, choice: simulationStages[0].best,
      title: simulationStages[0].title, skills: ['Analytical Thinking'], quality: 92,
      analysis: fallback, impacts: fallback.skill_impacts,
    };
    const beforeDNA = getDNA(original).find(item => item.name === 'Analytical Thinking')!.score;
    const first = applyActivity(original, activity);
    expect(getDNA(first).find(item => item.name === 'Analytical Thinking')!.score).toBe(beforeDNA + fallback.skill_impacts.Analytical);
    expect(calculateReadiness(first)).toBeGreaterThan(calculateReadiness(original));
    expect(first.simulationResults[0].impacts).toEqual(fallback.skill_impacts);
    expect(first.xp).toBe(original.xp + 20);
    expect(first.history.at(-1)?.reason).toContain('Analytical +4');
    expect(first.history.at(-1)?.reason.length).toBeLessThan(180);

    const revisedAnalysis = { ...fallback, explanation: 'A revised analysis of the same selected option.', skill_impacts: { ...fallback.skill_impacts, Analytical: fallback.skill_impacts.Analytical - 1 } };
    const revised = applyActivity(first, { ...activity, analysis: revisedAnalysis, impacts: revisedAnalysis.skill_impacts });
    expect(revised.simulationResults).toHaveLength(1);
    expect(revised.xp).toBe(first.xp);
    expect(getDNA(revised).find(item => item.name === 'Analytical Thinking')!.score).toBe(beforeDNA + revisedAnalysis.skill_impacts.Analytical);
    expect(applyActivity(revised, { ...activity, analysis: revisedAnalysis, impacts: revisedAnalysis.skill_impacts })).toBe(revised);
  });

  it('returns no projection growth at zero hours and uses diminishing, bounded gains otherwise', () => {
    const state = createDemo();
    const zero = projectTrajectory(state, 0, 6, 'AI/ML Engineer');
    expect(zero.at(-1)?.name).toBe('Readiness');
    expect(zero.every((entry) => entry.current === entry.projected)).toBe(true);

    const modest = projectTrajectory(state, 2, 6, 'AI/ML Engineer');
    const intensive = projectTrajectory(state, 5, 12, 'AI/ML Engineer');
    expect(modest.at(-1)!.projected).toBeGreaterThan(modest.at(-1)!.current);
    expect(intensive.at(-1)!.projected).toBeGreaterThanOrEqual(modest.at(-1)!.projected);
    expect(intensive.every((entry) => entry.projected <= 100)).toBe(true);
    expect(intensive.at(-1)?.name).toBe('Readiness');
  });

  it('provides the complete career, roadmap, simulation, and clearly demo-labeled opportunity catalog', () => {
    expect(careers).toHaveLength(11);
    expect(careers.map((career) => career.name)).toContain('Entrepreneur');
    expect(simulationStages).toHaveLength(3);
    expect(simulationStages[0]).toMatchObject({
      title: 'Stage 1 · Frame the problem',
      scenario: 'A company has data from 10,000 customers and wants to predict which customers may leave.',
      question: 'What should you do first?',
      options: [
        'Train a quick baseline to test whether the available fields contain a churn signal.',
        'Profile the labels, missingness, timing, and data quality before deciding what to model.',
        'Build a dashboard to show the team how churn patterns vary across customer groups.',
        'Compare an existing churn model so the team can move faster than building from scratch.',
      ],
      best: 1,
      strength: 'You recognized the importance of understanding the data before modeling.',
      improvement: 'Define the prediction objective and data quality requirements before proceeding.',
    });
    expect(roadmap).toHaveLength(6);
    expect(roadmap.every((level) => ['Task', 'Project', 'Assessment'].every((type) => level.tasks.some((task) => task.type === type)))).toBe(true);
    expect(opportunities.every((opportunity) => /demo/i.test(`${opportunity.title} ${opportunity.company} ${opportunity.category}`))).toBe(true);
  });
});
