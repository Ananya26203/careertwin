import { describe, expect, it } from 'vitest';
import { applyActivity, calculateReadiness, createDemo, createNew, getGaps, getRoadmap, matchOpportunity, opportunities, projectTrajectory, simulationStages } from './careerEngine';

describe('CareerTwin connected MVP flow', () => {
  it('moves from onboarding to learning, simulation, proof and matching with persistent state', () => {
    const demo = createDemo();
    const onboarding = createNew({ ...demo.profile, name: 'Flow Test', college: 'Example College' }, demo.skills);
    expect(onboarding.onboardingComplete).toBe(true);
    expect(onboarding.profile.name).toBe('Flow Test');
    let state = createDemo();
    expect(calculateReadiness(state)).toBe(67);
    const before = state.xp;
    for (let stage = 0; stage < simulationStages.length; stage++) {
      state = applyActivity(state, { id: `simulation-stage-${stage}`, kind: 'simulation', stage, choice: simulationStages[stage].best, title: simulationStages[stage].title, skills: ['Machine Learning', 'Problem Solving', 'Analytical Thinking'] });
    }
    expect(state.xp).toBe(before + 60);
    expect(calculateReadiness(state)).toBeGreaterThan(67);
    expect(state.simulationResults).toHaveLength(3);
    expect(getGaps(state).slice(0, 3).map(g => g.name)).toEqual(['Statistics', 'Machine Learning Fundamentals', 'Build an ML Project']);
    const projection = projectTrajectory(state, 2, 6, 'AI/ML Engineer');
    expect(projection.at(-1)!.projected).toBeGreaterThan(projection.at(-1)!.current);
    const projectTask = getRoadmap(state)[4].tasks.find(task => task.type === 'Project')!;
    state = applyActivity(state, { id: projectTask.id, kind: 'project', title: 'Customer Churn Prediction', skills: ['Python', 'Pandas', 'Machine Learning'], project: { id: 'flow-project', name: 'Customer Churn Prediction', description: 'A small reproducible baseline with documented evaluation and error analysis.', technologies: ['Python', 'Pandas'], role: 'Student developer', githubUrl: '', demoUrl: '', type: 'Personal project', date: new Date().toISOString().slice(0, 10), skills: ['Python', 'Pandas', 'Machine Learning'] } });
    expect(state.completed).toContain(projectTask.id);
    expect(state.projects.some(project => project.id === 'flow-project')).toBe(true);
    expect(state.evidence.some(e => e.sourceId === projectTask.id && e.skills.includes('Machine Learning'))).toBe(true);
    expect(getGaps(state).some(g => g.name === 'Build an ML Project')).toBe(false);
    const match = matchOpportunity(state, opportunities[0]);
    expect(match.score).toBeGreaterThan(0);
    expect(match.action.length).toBeGreaterThan(10);
    expect(match.strengths).toContain('Python');
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });
  it('adapts roadmap and projections to a changed career rather than relabeling AI tasks', () => {
    const state = createDemo();
    state.profile.target = 'Cybersecurity Analyst';
    const plan = getRoadmap(state);
    expect(plan).toHaveLength(6);
    expect(plan[0].skills).toContain('Networking');
    expect(plan[0].id).toContain('cybersecurity');
    const projection = projectTrajectory(state, 2, 6, state.profile.target);
    expect(projection[0].name).toBe('Networking');
    expect(projectTrajectory(state, 0, 6, state.profile.target).every(item => item.current === item.projected)).toBe(true);
  });
  it('preserves exploring as a neutral direction with discovery-first priorities', () => {
    const demo = createDemo();
    const state = createNew({ ...demo.profile, target: "I'm exploring", careers: [] }, []);
    expect(state.profile.target).toBe("I'm exploring");
    expect(getGaps(state)[0].name).toBe('Career Knowledge');
    expect(getRoadmap(state)[0].title).toBe('Career Discovery');
  });
});
