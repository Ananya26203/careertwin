import type {
  Activity,
  CareerPath,
  CareerState,
  DNAIndicator,
  Evidence,
  EvidenceStatus,
  Factors,
  Gap,
  Opportunity,
  Profile,
  Project,
  ReadinessBreakdown,
  RoadmapLevel,
  ScoreEvent,
  SimulationResult,
  Skill,
  SkillImpacts,
} from './careerTypes';

const clamp = (value: number, min = 0, max = 100) => Math.min(max, Math.max(min, value));
const round = (value: number) => Math.round(clamp(value));
const today = () => new Date().toISOString().slice(0, 10);
const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const normalized = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const levelFor = (score: number): Skill['level'] => score >= 80 ? 'Advanced' : score >= 50 ? 'Intermediate' : 'Beginner';

const careerData: CareerPath[] = [
  {
    id: 'ai-ml-engineer', name: 'AI/ML Engineer', category: 'Artificial Intelligence',
    description: 'Build, evaluate, and maintain data-informed machine-learning systems that solve defined problems.',
    responsibilities: ['Prepare and inspect datasets', 'Train and evaluate models', 'Work with product and engineering teams', 'Monitor model behavior and document limitations'],
    skills: ['Python', 'Statistics', 'Machine Learning', 'Data Analysis', 'Git/GitHub'],
    foundations: ['Programming fundamentals', 'Probability and statistics', 'Linear algebra basics', 'Data ethics and evaluation'],
    projects: ['Customer churn prediction', 'Image classifier with error analysis', 'Model evaluation dashboard'],
    opportunities: ['ML engineering internship', 'Data science project team', 'Research assistant'],
  },
  {
    id: 'software-engineer', name: 'Software Engineer', category: 'Software Development',
    description: 'Design, implement, test, and maintain software products with attention to reliability and user needs.',
    responsibilities: ['Build application features', 'Review and test code', 'Debug production issues', 'Collaborate on technical design'],
    skills: ['Programming', 'Data Structures', 'Git/GitHub', 'Testing', 'Communication'],
    foundations: ['Algorithms', 'Object-oriented design', 'Databases', 'Web and API fundamentals'],
    projects: ['Full-stack task manager', 'Public API client', 'Tested command-line tool'],
    opportunities: ['Software development internship', 'Open-source contribution', 'Campus engineering team'],
  },
  {
    id: 'data-scientist', name: 'Data Scientist', category: 'Data',
    description: 'Use statistics, code, and careful experiments to answer questions and communicate uncertainty.',
    responsibilities: ['Explore data', 'Form and test hypotheses', 'Build analytical models', 'Explain findings to stakeholders'],
    skills: ['Python', 'Statistics', 'Data Analysis', 'Visualization', 'Communication'],
    foundations: ['Probability', 'Experimental design', 'SQL', 'Data storytelling'],
    projects: ['Exploratory data report', 'A/B test analysis', 'Forecast with validation'],
    opportunities: ['Data science internship', 'Analytics research project', 'Student data challenge'],
  },
  {
    id: 'data-analyst', name: 'Data Analyst', category: 'Data',
    description: 'Turn operational data into reliable summaries, dashboards, and actionable questions.',
    responsibilities: ['Query and clean data', 'Build reports and dashboards', 'Track key metrics', 'Explain trends and caveats'],
    skills: ['SQL', 'Spreadsheets', 'Statistics', 'Visualization', 'Communication'],
    foundations: ['Descriptive statistics', 'Data quality', 'Dashboard design', 'Business metrics'],
    projects: ['Student performance dashboard', 'Cleaned public-data report', 'SQL analysis notebook'],
    opportunities: ['Business analytics internship', 'Research data assistant', 'Nonprofit analytics project'],
  },
  {
    id: 'cybersecurity-analyst', name: 'Cybersecurity Analyst', category: 'Security',
    description: 'Help protect systems by identifying risks, examining signals, and communicating practical mitigations.',
    responsibilities: ['Review security alerts', 'Document risks and incidents', 'Support vulnerability checks', 'Recommend mitigations'],
    skills: ['Networking', 'Linux', 'Security Fundamentals', 'Scripting', 'Communication'],
    foundations: ['Operating systems', 'TCP/IP', 'Threat modeling', 'Security ethics'],
    projects: ['Home-lab log analysis', 'Threat model for a demo app', 'Secure configuration checklist'],
    opportunities: ['Security operations internship', 'Campus cyber range', 'Responsible disclosure practice lab'],
  },
  {
    id: 'cloud-engineer', name: 'Cloud Engineer', category: 'Cloud',
    description: 'Configure and operate cloud infrastructure with a focus on availability, security, and cost awareness.',
    responsibilities: ['Provision cloud resources', 'Automate deployments', 'Monitor systems', 'Apply security and cost controls'],
    skills: ['Linux', 'Networking', 'Cloud Fundamentals', 'Scripting', 'Git/GitHub'],
    foundations: ['Virtualization', 'Identity and access', 'Networking', 'Infrastructure as code'],
    projects: ['Deploy a small web app', 'Automated backup demo', 'Infrastructure diagram and cost estimate'],
    opportunities: ['Cloud support internship', 'Student cloud lab', 'Platform engineering project'],
  },
  {
    id: 'devops-engineer', name: 'DevOps Engineer', category: 'Cloud',
    description: 'Improve how software is built, shipped, observed, and recovered through automation and collaboration.',
    responsibilities: ['Build CI/CD workflows', 'Automate environments', 'Monitor service health', 'Improve incident response'],
    skills: ['Linux', 'Git/GitHub', 'Scripting', 'Cloud Fundamentals', 'Containers'],
    foundations: ['Networking', 'Version control', 'Deployment patterns', 'Observability'],
    projects: ['CI pipeline for a demo app', 'Containerized service', 'Monitoring and recovery runbook'],
    opportunities: ['Platform engineering internship', 'Open-source infrastructure work', 'Campus DevOps team'],
  },
  {
    id: 'product-manager', name: 'Product Manager', category: 'Product',
    description: 'Help teams choose valuable problems, align on outcomes, and learn from users and product data.',
    responsibilities: ['Research user needs', 'Prioritize opportunities', 'Define success measures', 'Coordinate delivery and learning'],
    skills: ['Communication', 'Research', 'Data Analysis', 'Prioritization', 'Collaboration'],
    foundations: ['User interviews', 'Product metrics', 'Experiment design', 'Roadmapping'],
    projects: ['Interview-based opportunity brief', 'Feature experiment plan', 'Product metrics teardown'],
    opportunities: ['Associate product internship', 'Student product lab', 'Early-stage startup project'],
  },
  {
    id: 'ui-ux-designer', name: 'UI/UX Designer', category: 'Design',
    description: 'Research and design useful, accessible digital experiences, then test whether they work for people.',
    responsibilities: ['Understand user tasks', 'Create flows and prototypes', 'Run usability tests', 'Collaborate with engineers'],
    skills: ['User Research', 'Prototyping', 'Visual Design', 'Accessibility', 'Communication'],
    foundations: ['Interaction design', 'Information architecture', 'Usability', 'Design systems'],
    projects: ['Usability-tested campus service flow', 'Accessible mobile prototype', 'Design system starter kit'],
    opportunities: ['Product design internship', 'Student design studio', 'Nonprofit UX project'],
  },
  {
    id: 'researcher', name: 'Researcher', category: 'Research',
    description: 'Investigate a focused question using transparent methods, reproducible work, and careful interpretation.',
    responsibilities: ['Review relevant work', 'Design studies or experiments', 'Analyze results', 'Share methods and limitations'],
    skills: ['Statistics', 'Research Methods', 'Writing', 'Programming', 'Communication'],
    foundations: ['Research ethics', 'Literature review', 'Experimental design', 'Reproducibility'],
    projects: ['Reproduce a small published result', 'Structured literature review', 'Open research notebook'],
    opportunities: ['Undergraduate research assistant', 'Faculty lab project', 'Research poster collaboration'],
  },
  {
    id: 'entrepreneur', name: 'Entrepreneur', category: 'Product',
    description: 'Explore a customer problem, test a solution, and build a sustainable venture with measured risk.',
    responsibilities: ['Interview potential users', 'Test value propositions', 'Build and iterate a prototype', 'Manage team and resources'],
    skills: ['Communication', 'Customer Research', 'Prototyping', 'Data Analysis', 'Resilience'],
    foundations: ['Problem discovery', 'Business models', 'Experimentation', 'Ethical and financial basics'],
    projects: ['Customer discovery sprint', 'Landing-page demand test', 'Small service prototype'],
    opportunities: ['Campus incubator', 'Student founder program', 'Startup project team'],
  },
];

export const careers: CareerPath[] = careerData;

export const simulationStages = [
  {
    title: 'Stage 1 · Frame the problem',
    scenario: 'A company has data from 10,000 customers and wants to predict which customers may leave.',
    question: 'What should you do first?',
    options: [
      'Train a quick baseline to test whether the available fields contain a churn signal.',
      'Profile the labels, missingness, timing, and data quality before deciding what to model.',
      'Build a dashboard to show the team how churn patterns vary across customer groups.',
      'Compare an existing churn model so the team can move faster than building from scratch.',
    ],
    rationales: [
      'A baseline can quickly test feasibility and reveal whether a signal is present, but it should not be trusted until labels, prediction timing, and leakage have been checked.',
      'This first pass can uncover missingness, label ambiguity, and features that would not be available at prediction time before they bias a result.',
      'A dashboard can align the team around scale and patterns, although it will not answer the predictive question or validate the labels by itself.',
      'Reusing prior work may save time, but a churn model can encode a different target, population, and measurement window than this customer dataset.',
    ],
    best: 1,
    strength: 'You recognized the importance of understanding the data before modeling.',
    improvement: 'Define the prediction objective and data quality requirements before proceeding.',
  },
  {
    title: 'Stage 2 · Diagnose model performance',
    scenario: 'A first churn model looks accurate overall, but it misses many customers who actually leave. The dataset is imbalanced.',
    question: 'What is the most useful next step?',
    options: [
      'Use overall accuracy to meet the launch date, then watch the results before changing the model.',
      'Add promising product-usage features; richer signals could help the model catch more churners.',
      'Inspect class-level metrics, test thresholds against intervention capacity, and review error costs with the business team.',
      'Remove the unusual customers the model misclassified so their behavior does not skew the next training run.',
    ],
    rationales: [
      'A fast launch can generate feedback, but accuracy may conceal missed churners and monitoring later does not remove the cost of avoidable early mistakes.',
      'New usage signals can help, but adding them without examining false negatives may increase complexity or leakage without solving the actual error pattern.',
      'Class-level metrics and error costs reveal whether the model can support the intervention the team is planning, and thresholds must fit real capacity.',
      'Removing difficult examples makes validation look easier while discarding the customers whose errors need to be understood.',
    ],
    best: 2,
    strength: 'You focused on how errors affect the actual decision, not only a headline metric.',
    improvement: 'Compare precision and recall, then choose a threshold with stakeholders before changing the model.',
  },
  {
    title: 'Stage 3 · Plan a responsible launch',
    scenario: 'The team is considering a pilot. Churn interventions may be costly, and prediction quality varies across customer groups.',
    question: 'What should you recommend before a broad rollout?',
    options: [
      'Automate follow-ups above a 50% score; a clear threshold makes it easy to act at scale.',
      'Run a limited, human-reviewed pilot with a baseline, group-level checks, stop conditions, and a rollback owner.',
      'Hide prediction scores from support so staff rely on their own judgment instead of model bias.',
      'Delay any pilot until the model predicts nearly every customer correctly to avoid intervention mistakes.',
    ],
    rationales: [
      'A clear threshold looks operationally simple, but intervention cost, capacity, group performance, and monitoring must be checked before automation.',
      'A reversible pilot with a comparison baseline and group-level safeguards offers a measured way to learn before expanding use.',
      'Independent staff judgment limits some automation bias, but hiding all model context prevents useful review and makes improvement harder.',
      'Caution is appropriate, but perfect prediction is not a practical release bar; a small, safe pilot can test value and harm with explicit limits.',
    ],
    best: 1,
    strength: 'You balanced learning from a real pilot with monitoring, fairness checks, and a safe fallback.',
    improvement: 'State success and harm thresholds in advance, and make ownership for monitoring explicit.',
  },
] satisfies Array<{ title: string; scenario: string; question: string; options: string[]; rationales: string[]; best: number; strength: string; improvement: string }>;

export const roadmap: RoadmapLevel[] = [
  {
    id: 'level-1-programming', title: 'Programming Foundations', subtitle: 'Build dependable problem-solving habits.', hours: 18,
    skills: ['Python', 'C', 'Problem Solving'], tasks: [
      { id: 'l1-functions', title: 'Write and test five small functions', type: 'Task', skill: 'Python' },
      { id: 'l1-collections', title: 'Build a small console program using collections', type: 'Project', skill: 'Python' },
      { id: 'l1-assessment', title: 'Complete a fundamentals coding check', type: 'Assessment', skill: 'Problem Solving' },
    ],
  },
  {
    id: 'level-2-python-data', title: 'Python + Data Handling', subtitle: 'Move from code basics to useful datasets.', hours: 24,
    skills: ['Python', 'NumPy', 'Pandas', 'Data Analysis'], tasks: [
      { id: 'l2-csv', title: 'Load, inspect, and clean a CSV file', type: 'Task', skill: 'Pandas' },
      { id: 'l2-visualize', title: 'Demonstrate a clear chart and written takeaway', type: 'Assessment', skill: 'Data Analysis' },
      { id: 'l2-mini-project', title: 'Build a reproducible data notebook', type: 'Project', skill: 'Python' },
    ],
  },
  {
    id: 'level-3-statistics', title: 'Statistics', subtitle: 'Reason carefully about variation and evidence.', hours: 22,
    skills: ['Statistics', 'Mathematics', 'Probability'], tasks: [
      { id: 'l3-distributions', title: 'Compare distributions and summarize uncertainty', type: 'Task', skill: 'Statistics' },
      { id: 'l3-sampling', title: 'Analyze sample data and report uncertainty', type: 'Project', skill: 'Probability' },
      { id: 'l3-assessment', title: 'Explain a statistical result and its limits', type: 'Assessment', skill: 'Statistics' },
    ],
  },
  {
    id: 'level-4-machine-learning', title: 'Machine Learning', subtitle: 'Build sound evaluation habits before tuning models.', hours: 32,
    skills: ['Machine Learning', 'Feature Engineering', 'Model Evaluation'], tasks: [
      { id: 'l4-baseline', title: 'Train a simple baseline and document the split', type: 'Task', skill: 'Machine Learning' },
      { id: 'l4-metrics', title: 'Compare precision, recall, and a confusion matrix', type: 'Assessment', skill: 'Model Evaluation' },
      { id: 'l4-error-analysis', title: 'Build an error-analysis notebook and record limitations', type: 'Project', skill: 'Feature Engineering' },
    ],
  },
  {
    id: 'level-5-real-projects', title: 'Real-world Projects', subtitle: 'Turn a relevant question into traceable evidence.', hours: 38,
    skills: ['Machine Learning', 'Data Analysis', 'Communication'], tasks: [
      { id: 'l5-scope', title: 'Write a problem statement and data plan', type: 'Task', skill: 'Data Analysis' },
      { id: 'l5-ml-project', title: 'Build and evaluate a small ML project', type: 'Project', skill: 'Machine Learning' },
      { id: 'l5-review', title: 'Present findings, risks, and next steps', type: 'Assessment', skill: 'Communication' },
    ],
  },
  {
    id: 'level-6-portfolio', title: 'Portfolio + Internship Readiness', subtitle: 'Make your work clear, reproducible, and reviewable.', hours: 20,
    skills: ['Git/GitHub', 'Communication', 'Interview Practice'], tasks: [
      { id: 'l6-readme', title: 'Publish a clear project README and setup steps', type: 'Task', skill: 'Git/GitHub' },
      { id: 'l6-portfolio', title: 'Curate two projects with honest evidence', type: 'Project', skill: 'Communication' },
      { id: 'l6-interview', title: 'Practice an evidence-led project walkthrough', type: 'Assessment', skill: 'Interview Practice' },
    ],
  },
];

// These are intentionally mock/demo listings, not live vacancies or endorsements.
export const opportunities: Opportunity[] = [
  {
    id: 'demo-python-data-intern', title: 'Python Data Intern · Demo Listing', company: 'Northstar Learning Lab (Demo)', category: 'Demo internship', location: 'Remote · India', duration: '8 weeks · part-time',
    skills: ['Python', 'Data Analysis', 'Git/GitHub'], description: 'A sample mentored data-cleaning and reporting project for students. Demo opportunity only; confirm any real opening directly with an organization.',
  },
  {
    id: 'demo-ml-research-assistant', title: 'ML Research Assistant · Demo Listing', company: 'Open Systems Lab (Demo)', category: 'Demo research project', location: 'Hybrid · Bengaluru', duration: '10 weeks · flexible',
    skills: ['Statistics', 'Machine Learning', 'Python'], description: 'A mock research project focused on baseline models, evaluation, and reproducible notebooks. Demo listing only; not a live vacancy.',
  },
  {
    id: 'demo-software-fellow', title: 'Student Software Fellow · Demo Listing', company: 'Campus Build Collective (Demo)', category: 'Demo project', location: 'Remote · India', duration: '6 weeks · team project',
    skills: ['Programming', 'Git/GitHub', 'Communication'], description: 'A sample small-team software build with code review and a documented handoff. Demo opportunity only; no application is being accepted.',
  },
  {
    id: 'demo-data-volunteer', title: 'Community Data Project · Demo Listing', company: 'Civic Metrics Studio (Demo)', category: 'Demo project', location: 'Remote · India', duration: '4 weeks · volunteer sample',
    skills: ['Data Analysis', 'Statistics', 'Communication'], description: 'A mock project exploring an open dataset and communicating limitations. Demo listing only; verify details before acting on opportunities.',
  },
];

const demoProfile: Profile = {
  name: 'Ananya Ray', college: 'Example Institute of Technology', degree: 'B.Tech', year: '1st Year', branch: 'CSE',
  target: 'AI/ML Engineer', careers: ['AI/ML Engineer', 'Software Engineer'], interests: ['Artificial Intelligence', 'Machine Learning', 'Data Science'],
  dailyHours: 2, learningStyle: 'Hands-on projects', environment: 'Collaborative', location: 'India', internship: 'Open to remote and local internships',
};

const makeSkill = (id: string, name: string, score: number): Skill => ({ id, name, score, level: levelFor(score), lastPracticed: today() });
const demoProjects = (): Project[] => [
  {
    id: 'demo-student-management', name: 'Student Management System',
    description: 'A foundational student-record management app demonstrating programming, data organization, and CRUD workflows.',
    technologies: ['C'], role: 'Student developer', githubUrl: '', demoUrl: '', type: 'Academic project', date: '2026-09-15', skills: ['C', 'Programming', 'Problem Solving'],
  },
  {
    id: 'demo-python-analysis', name: 'Basic Python Data Analysis',
    description: 'A beginner notebook exploring a small dataset with Python and summarizing initial patterns.',
    technologies: ['Python'], role: 'Student analyst', githubUrl: '', demoUrl: '', type: 'Learning project', date: '2026-10-20', skills: ['Python', 'Data Analysis'],
  },
];

const demoEvidence = (projects: Project[]): Evidence[] => [
  { id: 'demo-evidence-coding-check', title: 'Introductory coding assessment', skills: ['Python', 'C', 'Problem Solving'], status: 'Assessment-based', date: '2026-10-28', sourceId: 'demo-coding-assessment' },
  { id: 'demo-evidence-hackathon', title: 'Hackathon participation (self-reported)', skills: ['Python', 'Communication', 'Collaboration'], status: 'Self-reported', date: '2026-10-12', sourceId: 'demo-hackathon' },
  ...projects.map((project) => ({ id: `evidence-${project.id}`, title: project.name, skills: [...project.skills], status: 'Activity-based' as EvidenceStatus, date: project.date, sourceId: project.id })),
  { id: 'demo-evidence-simulation', title: 'AI/ML churn simulation · initial decision', skills: ['Machine Learning', 'Problem Solving', 'Data Analysis'], status: 'Activity-based', date: '2026-11-18', sourceId: 'simulation-stage-0' },
];

export function createDemo(): CareerState {
  const projects = demoProjects();
  return {
    version: 1,
    profile: { ...demoProfile, careers: [...demoProfile.careers], interests: [...demoProfile.interests] },
    skills: [
      { ...makeSkill('python', 'Python', 78), lastPracticed: new Date(Date.now() - 35 * 86_400_000).toISOString().slice(0, 10) }, makeSkill('c', 'C', 70), makeSkill('problem-solving', 'Problem Solving', 71),
      makeSkill('mathematics', 'Mathematics', 42), makeSkill('machine-learning', 'Machine Learning', 36),
      makeSkill('communication', 'Communication', 59), makeSkill('html', 'HTML', 65),
    ],
    projects,
    evidence: demoEvidence(projects),
    // 72*30% + 64*20% + 71*20% + 60*15% + 64*10% + 59*5% = 66.95 => 67.
    factors: { skills: 72, projects: 64, problemSolving: 71, simulation: 60, consistency: 64, communication: 59 },
    xp: 120, streak: 4,
    completed: ['demo-coding-assessment', 'demo-hackathon', 'demo-simulation-preview'],
    simulationResults: [],
    history: [{ id: 'demo-initial-progress', previous: 62, current: 67, reason: 'Your Python data analysis project strengthened your project and analytical evidence.', date: new Date(Date.now() - 86_400_000).toISOString() }], savedOpportunities: [], rescue: null, onboardingComplete: true,
  };
}

function findSkill(skills: Skill[], requested: string): Skill | undefined {
  const key = normalized(requested);
  const exact = skills.find(skill => normalized(skill.name) === key);
  if (exact) return exact;
  if (['programming', 'coding', 'scripting'].includes(key)) {
    return skills.find(skill => ['python', 'c', 'javascript', 'typescript'].includes(normalized(skill.name)));
  }
  const groups = [
    ['machine learning', 'ml', 'ml fundamentals', 'machine learning fundamentals'],
    ['mathematics', 'math', 'statistics', 'probability'],
    ['programming', 'coding', 'computer programming'],
    ['data analysis', 'data analytics', 'analytics'],
    ['git github', 'github', 'git'],
    ['problem solving', 'problem solving skills', 'algorithms', 'coding challenge'],
  ];
  const group = groups.find((aliases) => aliases.includes(key) || aliases.some((alias) => key.startsWith(`${alias} `)));
  const searchNames = group ?? [key];
  return skills.find((skill) => {
    const skillName = normalized(skill.name);
    return skillName === key || searchNames.includes(skillName) || searchNames.some((alias) => skillName === alias || alias.startsWith(`${skillName} `));
  });
}

const mean = (values: number[], fallback = 0) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : fallback;

export function createNew(profile: Profile, skills: Skill[]): CareerState {
  const copiedSkills = skills.map((skill) => ({ ...skill, score: round(skill.score), level: levelFor(skill.score) }));
  const technical = copiedSkills.filter((skill) => !['communication', 'leadership'].includes(normalized(skill.name)));
  const problem = findSkill(copiedSkills, 'Problem Solving')?.score ?? mean(technical.map((skill) => skill.score), 30);
  const communication = findSkill(copiedSkills, 'Communication')?.score ?? 35;
  const factors: Factors = {
    skills: round(mean(technical.map((skill) => skill.score), 20)), projects: 15,
    problemSolving: round(problem), simulation: 20, consistency: 30, communication: round(communication),
  };
  return {
    version: 1,
    profile: { ...profile, careers: [...profile.careers], interests: [...profile.interests] },
    skills: copiedSkills, projects: [], evidence: [], factors, xp: 0, streak: 0,
    completed: [], simulationResults: [], history: [], savedOpportunities: [], rescue: null, onboardingComplete: true,
  };
}

const impactKeys: (keyof SkillImpacts)[] = ['Analytical', 'Technical', 'Problem Solving', 'Communication', 'Career Knowledge'];

function simulationImpactTotals(state: CareerState): SkillImpacts {
  const totals: SkillImpacts = { Analytical: 0, Technical: 0, 'Problem Solving': 0, Communication: 0, 'Career Knowledge': 0 };
  for (const result of state.simulationResults) {
    for (const key of impactKeys) totals[key] += result.impacts?.[key] ?? 0;
  }
  return totals;
}

export function getReadinessBreakdown(state: CareerState): ReadinessBreakdown {
  const { skills, projects, problemSolving, simulation, consistency, communication } = state.factors;
  const impacts = simulationImpactTotals(state);
  const evidence = (problemSolving * 20 + consistency * 10 + communication * 5) / 35;
  const groups = [
    { label: 'Skills' as const, weight: 30, value: clamp(skills + impacts.Technical), details: '30% · overall technical skills factor; includes the net Technical impact from your current simulation decisions.' },
    { label: 'Projects' as const, weight: 20, value: clamp(projects), details: '20% · documented project work (no new projects were inferred from simulation choices).' },
    { label: 'Evidence' as const, weight: 35, value: clamp(evidence + impacts.Analytical + impacts['Problem Solving'] + impacts.Communication), details: `35% aggregate · Problem Solving ${Math.round(problemSolving)}% (20 points), Consistency ${Math.round(consistency)}% (10 points), Communication ${Math.round(communication)}% (5 points), plus net decision impacts.` },
    { label: 'Simulations' as const, weight: 15, value: clamp(simulation + impacts['Career Knowledge']), details: '15% · simulation factor plus the net Career Knowledge impact from your current simulation decisions.' },
  ].map(group => ({ ...group, contribution: group.value * group.weight / 100 }));
  const total = groups.reduce((sum, group) => sum + group.contribution, 0);
  return { score: round(total), total, groups };
}

export function calculateReadiness(state: CareerState): number {
  return getReadinessBreakdown(state).score;
}

function evidenceFor(state: CareerState, names: string[]): Evidence[] {
  const wanted = names.map(normalized);
  return state.evidence.filter((entry) => entry.skills.some((skill) => {
    const key = normalized(skill);
    return wanted.some((name) => key === name || (name === 'machine learning' && ['ml', 'ml fundamentals'].includes(key)) || (name === 'statistics' && ['math', 'mathematics', 'probability'].includes(key)));
  }));
}

export function getDNA(state: CareerState): DNAIndicator[] {
  const techSkills = state.skills.filter((skill) => !['communication', 'leadership'].includes(normalized(skill.name)));
  const impacts = simulationImpactTotals(state);
  const technical = round(clamp(state.factors.skills + impacts.Technical));
  const math = findSkill(state.skills, 'Mathematics')?.score ?? 25;
  const ml = findSkill(state.skills, 'Machine Learning')?.score ?? 20;
  const python = findSkill(state.skills, 'Python')?.score ?? 20;
  const projectNames = state.projects.map((project) => project.name);
  const simCount = state.simulationResults.length;
  const allEvidenceKinds = new Set(state.evidence.map((entry) => entry.status)).size;
  const analytical = round(clamp((math * 0.25) + (ml * 0.25) + (state.factors.problemSolving * 0.5) + impacts.Analytical));
  const problemSolving = round(clamp(state.factors.problemSolving + impacts['Problem Solving']));
  const communication = round(clamp(state.factors.communication + impacts.Communication));
  const creativity = round(clamp(35 + Math.min(25, projectNames.length * 8) + Math.min(20, allEvidenceKinds * 5) + (state.factors.projects - 50) * 0.2));
  const aiStageIds = new Set(state.simulationResults.filter(result => result.analysis).map(result => `simulation-stage-${result.stage}`));
  const legacySimCount = state.simulationResults.filter(result => !result.analysis).length;
  const careerKnowledge = round(clamp(35 + legacySimCount * 12 + state.completed.filter((id) => (id.includes('career') || id.includes('simulation')) && !aiStageIds.has(id)).length * 3 + impacts['Career Knowledge']));
  const leadership = round(clamp(35 + (evidenceFor(state, ['Leadership', 'Collaboration', 'Communication']).length * 8) + Math.max(0, state.factors.communication - 50) * 0.3));
  const adaptability = round(clamp(30 + Math.min(20, state.skills.length * 2) + Math.min(20, allEvidenceKinds * 5) + Math.min(20, state.completed.length * 1.5)));
  const explanations: Record<string, string> = {
    'Technical Skills': `${techSkills.length} technical skills are on your profile; Python is ${python}% and your current skill evidence includes ${state.evidence.length} records.`,
    'Problem Solving': `Estimated from a ${problemSolving}% problem-solving factor and ${evidenceFor(state, ['Problem Solving', 'Algorithms']).length} related evidence record(s).`,
    'Analytical Thinking': `Estimated from Mathematics (${math}%), Machine Learning (${ml}%), and problem-solving activity; these are indicators, not validated measures.`,
    Creativity: projectNames.length ? `Based on ${projectNames.length} recorded project(s) and the range of evidence types; no personality inference is used.` : 'No project evidence is logged yet; this estimate will change as you build and document work.',
    Communication: `Current communication factor is ${communication}%; ${evidenceFor(state, ['Communication', 'Writing', 'Presentation']).length} related evidence record(s) are logged.`,
    Projects: `${state.projects.length} project(s) are recorded, with a current project factor of ${state.factors.projects}%.`,
    Consistency: `Current consistency factor is ${state.factors.consistency}% with a ${state.streak}-day activity streak.`,
    'Career Knowledge': simCount ? `${simCount} career simulation decision(s) are recorded; review quality matters more than completion alone.` : 'No completed career simulation is recorded yet; try a scenario to add decision evidence.',
    Leadership: `Estimated from collaboration/communication evidence (${evidenceFor(state, ['Leadership', 'Collaboration', 'Communication']).length} record(s)); this is not a validated leadership assessment.`,
    Adaptability: `Estimated from ${state.skills.length} listed skills, ${allEvidenceKinds} evidence type(s), and ${state.completed.length} completed activities.`,
  };
  const indicators: DNAIndicator[] = [
    { name: 'Technical Skills', score: technical, explanation: explanations['Technical Skills'] },
    { name: 'Problem Solving', score: problemSolving, explanation: explanations['Problem Solving'] },
    { name: 'Analytical Thinking', score: analytical, explanation: explanations['Analytical Thinking'] },
    { name: 'Creativity', score: creativity, explanation: explanations.Creativity },
    { name: 'Communication', score: communication, explanation: explanations.Communication },
    { name: 'Projects', score: state.factors.projects, explanation: explanations.Projects },
    { name: 'Consistency', score: state.factors.consistency, explanation: explanations.Consistency },
    { name: 'Career Knowledge', score: careerKnowledge, explanation: explanations['Career Knowledge'] },
    { name: 'Leadership', score: leadership, explanation: explanations.Leadership },
    { name: 'Adaptability', score: adaptability, explanation: explanations.Adaptability },
  ];
  return indicators;
}

function hasDemonstration(state: CareerState, skill: string): boolean {
  const evidence = evidenceFor(state, [skill]);
  const current = findSkill(state.skills, skill)?.score ?? 0;
  // A simulation or self-report alone is not treated as mastery; credible repeated evidence plus skill signal can close a gap.
  const strongerEvidence = evidence.some((item) => item.status === 'Assessment-based' || item.status === 'Repository-based' || item.status === 'Activity-based');
  return current >= 68 || (current >= 50 && strongerEvidence);
}

export function getGaps(state: CareerState, target?: string): Gap[] {
  if (normalized(target ?? state.profile.target) === 'i m exploring') {
    return [
      { name: 'Career Knowledge', score: getDNA(state).find(d => d.name === 'Career Knowledge')?.score ?? 0, target: 70, importance: 100, reason: 'Explore responsibilities before choosing a direction.', action: 'Compare two careers and try a real-work simulation.' },
      { name: 'Build a Small Project', score: Math.min(65, state.projects.length * 25), target: 65, importance: 95, reason: 'A small artifact helps you discover the work you enjoy and can demonstrate.', action: 'Build one small program, notebook or prototype and reflect on the experience.' },
      { name: 'Problem Solving', score: state.factors.problemSolving, target: 75, importance: 85, reason: 'Practical reasoning transfers across career paths.', action: 'Complete one focused challenge and record how you approached it.' },
    ].filter(gap => gap.score < gap.target);
  }
  const career = careerData.find((entry) => normalized(entry.name) === normalized(target ?? state.profile.target)) ?? careerData[0];
  const isAI = normalized(career.name) === 'ai ml engineer';
  const candidates: Gap[] = isAI ? [
    {
      name: 'Statistics', score: findSkill(state.skills, 'Mathematics')?.score ?? 0, target: 70, importance: 100,
      reason: 'Statistical reasoning supports sound evaluation and helps distinguish real patterns from noise.',
      action: 'Practice distributions, sampling, and confidence intervals on a small dataset.',
    },
    {
      name: 'Machine Learning Fundamentals', score: findSkill(state.skills, 'Machine Learning')?.score ?? 0, target: 70, importance: 95,
      reason: 'Your current ML signal is still developing; model evaluation and baselines are core to this path.',
      action: 'Train a simple baseline, compare metrics, and document its limitations.',
    },
    {
      name: 'Build an ML Project', score: state.projects.some((project) => project.skills.some((skill) => ['machine learning', 'ml'].includes(normalized(skill)))) ? 65 : 0, target: 65, importance: 92,
      reason: 'Your current projects show programming and data-analysis practice, but no completed ML project is recorded.',
      action: 'Build a small, reproducible ML project with a baseline, evaluation, and error analysis.',
    },
    {
      name: 'NumPy / Pandas', score: Math.max(findSkill(state.skills, 'NumPy')?.score ?? 0, findSkill(state.skills, 'Pandas')?.score ?? 0), target: 60, importance: 78,
      reason: 'Array and tabular-data tools make data preparation repeatable.', action: 'Load, clean, and summarize a CSV using NumPy or Pandas.',
    },
    {
      name: 'Git/GitHub', score: findSkill(state.skills, 'Git/GitHub')?.score ?? 0, target: 55, importance: 68,
      reason: 'A clear version-controlled portfolio makes project work easier to review.', action: 'Create a repository with setup instructions and a concise README.',
    },
  ] : career.skills.map((skill, index) => ({
    name: skill, score: findSkill(state.skills, skill)?.score ?? 0, target: 65,
    importance: Math.max(50, 90 - index * 7), reason: `${skill} is commonly used in ${career.name} work and is part of the selected path's foundation.`,
    action: `Complete a focused ${skill} task and record what you learned as evidence.`,
  }));
  return candidates
    .filter((gap) => gap.score < gap.target && !hasDemonstration(state, gap.name))
    .sort((a, b) => b.importance - a.importance || a.score - b.score);
}

function projectedValue(current: number, studyHours: number, tau: number, maxFraction = 0.72) {
  if (studyHours <= 0) return round(current);
  const fraction = maxFraction * (1 - Math.exp(-studyHours / tau));
  return round(current + (100 - current) * fraction);
}

export function projectTrajectory(state: CareerState, hours: number, months: number, target: string): { name: string; current: number; projected: number }[] {
  const safeHours = Math.max(0, Number.isFinite(hours) ? hours : 0);
  const safeMonths = Math.max(0, Number.isFinite(months) ? months : 0);
  const studyHours = safeHours * 30 * safeMonths;
  const python = findSkill(state.skills, 'Python')?.score ?? 25;
  const mathematics = findSkill(state.skills, 'Mathematics')?.score ?? 25;
  const machineLearning = findSkill(state.skills, 'Machine Learning')?.score ?? 20;
  const currentReadiness = calculateReadiness(state);
  const selectedCareer = careerData.find(career => normalized(career.name) === normalized(target));
  if (selectedCareer && selectedCareer.id !== 'ai-ml-engineer') {
    const metrics = selectedCareer.skills.slice(0, 3).map((name, index) => {
      const current = findSkill(state.skills, name)?.score ?? 0;
      return { name, current, projected: projectedValue(current, studyHours, 720 + index * 200, 0.65) };
    });
    const gain = mean(metrics.map(metric => metric.projected - metric.current), 0);
    return [...metrics,
      { name: 'Projects', current: state.factors.projects, projected: projectedValue(state.factors.projects, studyHours, 1150, 0.56) },
      { name: 'Readiness', current: currentReadiness, projected: round(currentReadiness + gain * 0.35) },
    ];
  }
  if (studyHours === 0) return [
    { name: 'Python', current: python, projected: python },
    { name: 'Mathematics', current: mathematics, projected: mathematics },
    { name: 'Machine Learning', current: machineLearning, projected: machineLearning },
    { name: 'Projects', current: state.factors.projects, projected: state.factors.projects },
    { name: 'Readiness', current: currentReadiness, projected: currentReadiness },
  ];
  const monthsFactor = Math.min(1, safeMonths / 12);
  const targetCareer = careerData.find((career) => normalized(career.name) === normalized(target));
  const targetBonus = targetCareer?.id === 'ai-ml-engineer' ? 1 : 0.88;
  const pyProjected = projectedValue(python, studyHours, 1050, 0.62 * targetBonus);
  const mathProjected = projectedValue(mathematics, studyHours, 700, 0.72 * targetBonus);
  const mlProjected = projectedValue(machineLearning, studyHours, 780, 0.74 * targetBonus);
  const projectsProjected = projectedValue(state.factors.projects, studyHours, 1150, 0.56);
  const skillsFactorProjected = round(state.factors.skills + mean([pyProjected - python, mathProjected - mathematics, mlProjected - machineLearning]) * 0.55);
  const projectedFactors: Factors = {
    skills: skillsFactorProjected,
    projects: projectsProjected,
    problemSolving: projectedValue(state.factors.problemSolving, studyHours, 1500, 0.35),
    simulation: projectedValue(state.factors.simulation, studyHours, 1800, 0.30),
    consistency: projectedValue(state.factors.consistency, studyHours, 1150, 0.42),
    communication: projectedValue(state.factors.communication, studyHours, 2400, 0.22),
  };
  const projectedReadiness = calculateReadiness({ ...state, factors: projectedFactors });
  // The multiplier keeps long-horizon estimates contextual instead of assuming every study hour becomes a score point.
  const timeAdjustedReadiness = round(currentReadiness + (projectedReadiness - currentReadiness) * (0.7 + 0.3 * monthsFactor));
  return [
    { name: 'Python', current: python, projected: pyProjected },
    { name: 'Mathematics', current: mathematics, projected: mathProjected },
    { name: 'Machine Learning', current: machineLearning, projected: mlProjected },
    { name: 'Projects', current: state.factors.projects, projected: projectsProjected },
    { name: 'Readiness', current: currentReadiness, projected: timeAdjustedReadiness },
  ];
}

function activityReward(activity: Activity): number {
  if (activity.kind === 'simulation') return 0;
  if (activity.kind === 'assessment') return 25;
  if (activity.kind === 'project') return 30;
  return 10;
}

const simulationQuality = (stage: number, choice: number): number => {
  const qualityByStage = [[35, 92, 58, 43], [48, 55, 92, 35], [30, 92, 60, 42]];
  return qualityByStage[stage]?.[choice] ?? 35;
};
const simulationReward = (_quality: number) => 20;
const simulationContribution = (quality: number) => (quality - 50) * 0.2;

function updateSkillScores(skills: Skill[], requested: string[], increment: number): { skills: Skill[]; averageGain: number } {
  const next = skills.map((skill) => ({ ...skill }));
  const touched = new Set<string>();
  const gains: number[] = [];
  for (const name of requested) {
    const key = normalized(name);
    if (!key || touched.has(key)) continue;
    touched.add(key);
    let skill = findSkill(next, name);
    if (!skill) {
      const initial = Math.min(45, 28 + increment);
      skill = makeSkill(slug(name), name.trim(), initial);
      next.push(skill);
      gains.push(initial - 28);
    } else {
      const before = skill.score;
      skill.score = round(skill.score + increment);
      skill.level = levelFor(skill.score);
      skill.lastPracticed = today();
      gains.push(skill.score - before);
    }
  }
  return { skills: next, averageGain: mean(gains, 0) };
}

function adjustSkillScores(skills: Skill[], requested: string[], amount: number): Skill[] {
  const next = skills.map((skill) => ({ ...skill }));
  for (const name of new Set(requested.map(normalized).filter(Boolean))) {
    const skill = findSkill(next, name);
    if (!skill) continue;
    skill.score = round(skill.score + amount);
    skill.level = levelFor(skill.score);
    skill.lastPracticed = today();
  }
  return next;
}

function newEvidence(id: string, title: string, skills: string[], status: EvidenceStatus, sourceId: string): Evidence {
  return { id, title, skills: [...new Set(skills.filter(Boolean))], status, date: today(), sourceId };
}

function eventReason(title: string, before: number, after: number, extra: string) {
  const difference = after - before;
  const movement = difference > 0 ? `increased ${before}% → ${after}% (+${difference})` : difference < 0 ? `changed ${before}% → ${after}% (${difference})` : `remained at ${after}%`;
  return `${title}: readiness ${movement}. ${extra}`;
}

export function applyActivity(state: CareerState, activity: Activity): CareerState {
  const isSimulation = activity.kind === 'simulation';
  const currentResult = isSimulation ? state.simulationResults.find((result) => result.stage === activity.stage) : undefined;
  if (isSimulation && (!Number.isInteger(activity.stage) || activity.stage < 0 || activity.stage >= simulationStages.length || !Number.isInteger(activity.choice) || activity.choice < 0 || activity.choice >= simulationStages[activity.stage].options.length)) return state;
  if (isSimulation && activity.quality !== undefined && (!Number.isFinite(activity.quality) || activity.quality < 0 || activity.quality > 100)) return state;
  if (isSimulation && currentResult?.choice === activity.choice) {
    const newQuality = activity.quality ?? simulationQuality(activity.stage, activity.choice);
    const sameImpacts = JSON.stringify(currentResult.impacts ?? null) === JSON.stringify(activity.impacts ?? null);
    const sameAnalysis = JSON.stringify(currentResult.analysis ?? null) === JSON.stringify(activity.analysis ?? null);
    if (currentResult.quality === newQuality && sameImpacts && sameAnalysis && currentResult.analysisSource === activity.analysisSource) return state;
  }
  if (!isSimulation && state.completed.includes(activity.id)) return state;

  const beforeReadiness = calculateReadiness(state);
  let next: CareerState = {
    ...state,
    profile: { ...state.profile, careers: [...state.profile.careers], interests: [...state.profile.interests] },
    skills: state.skills.map((skill) => ({ ...skill })),
    projects: state.projects.map((project) => ({ ...project, technologies: [...project.technologies], skills: [...project.skills] })),
    evidence: state.evidence.map((entry) => ({ ...entry, skills: [...entry.skills] })),
    factors: { ...state.factors }, completed: [...state.completed], simulationResults: [...state.simulationResults],
    history: [...state.history], savedOpportunities: [...state.savedOpportunities],
  };
  let reason = '';
  if (isSimulation) {
    const quality = activity.quality ?? simulationQuality(activity.stage, activity.choice);
    const results = state.simulationResults.filter((result) => result.stage !== activity.stage);
    const proposedImpacts = activity.impacts ?? activity.analysis?.skill_impacts;
    const impacts = proposedImpacts ? Object.fromEntries(impactKeys.map(key => [key, clamp(proposedImpacts[key] ?? 0, -4, 8)])) as SkillImpacts : undefined;
    results.push({ stage: activity.stage, choice: activity.choice, quality, completedAt: new Date().toISOString(), ...(impacts ? { impacts } : {}), ...(activity.analysis ? { analysis: activity.analysis } : {}), ...(activity.analysisSource ? { analysisSource: activity.analysisSource } : {}) });
    const oldContribution = state.simulationResults.reduce((sum, result) => sum + (result.analysis ? 0 : simulationContribution(result.quality)), 0);
    const newContribution = results.reduce((sum, result) => sum + (result.analysis ? 0 : simulationContribution(result.quality)), 0);
    next.simulationResults = results.sort((a, b) => a.stage - b.stage);
    next.factors.simulation = clamp(state.factors.simulation - oldContribution + newContribution);
    const priorEvidence = state.evidence.find((entry) => entry.sourceId === `simulation-stage-${activity.stage}`);
    if (currentResult && priorEvidence && !currentResult.analysis) next.skills = adjustSkillScores(next.skills, priorEvidence.skills, -(2 + currentResult.quality / 100));
    const oldSkillFactor = currentResult && !currentResult.analysis ? 0.5 + currentResult.quality * 0.01 : 0;
    const oldProblemBonus = currentResult && !currentResult.analysis ? (currentResult.quality >= 80 ? 2.5 : 1) : 0;
    next.factors.skills = clamp(state.factors.skills - oldSkillFactor);
    next.factors.problemSolving = clamp(state.factors.problemSolving - oldProblemBonus);
    if (!activity.analysis) {
      const skillUpdate = updateSkillScores(next.skills, activity.skills, 2 + quality / 100);
      next.skills = skillUpdate.skills;
      const newSkillFactor = 0.5 + quality * 0.01;
      const newProblemBonus = quality >= 80 ? 2.5 : 1;
      next.factors.skills = clamp(state.factors.skills - oldSkillFactor + newSkillFactor);
      next.factors.problemSolving = clamp(state.factors.problemSolving - oldProblemBonus + newProblemBonus);
    }
    next.factors.consistency = clamp(state.factors.consistency - (currentResult && !currentResult.analysis ? 0.5 : 0) + (activity.analysis ? 0 : 0.5));
    const stableId = `simulation-stage-${activity.stage}`;
    if (!next.completed.includes(stableId)) next.completed.push(stableId);
    const stage = simulationStages[activity.stage];
    const chosenBest = activity.choice === stage.best;
    const message = chosenBest ? stage.strength : stage.improvement;
    const evidenceId = `evidence-${stableId}`;
    const entry = newEvidence(evidenceId, `Career simulation · ${stage.title}`, activity.skills, 'Activity-based', stableId);
    const existingEvidenceIndex = next.evidence.findIndex((evidence) => evidence.id === evidenceId || evidence.sourceId === stableId);
    if (existingEvidenceIndex >= 0) next.evidence[existingEvidenceIndex] = entry;
    else next.evidence.push(entry);
    const xpChange = simulationReward(quality) - (currentResult ? simulationReward(currentResult.quality) : 0);
    next.xp = Math.max(0, state.xp + xpChange);
    const visibleImpacts = impactKeys.filter(key => impacts?.[key]).slice(0, 3);
    const impactSummary = visibleImpacts.map(key => `${key} ${impacts![key] > 0 ? '+' : ''}${impacts![key]}`).join(', ');
    const otherImpactCount = impactKeys.filter(key => impacts?.[key]).length - visibleImpacts.length;
    reason = activity.analysis
      ? `${activity.analysis.verdict} AI · ${impactSummary || 'no skill impacts'}${otherImpactCount ? `, +${otherImpactCount} more skill signals` : ''}.`
      : `${message} Decision quality ${quality}/100; this choice replaces the prior result for this stage.`;
  } else {
    const reward = activityReward(activity);
    const increment = activity.kind === 'assessment' ? 4 : activity.kind === 'project' ? 3.5 : 2.5;
    const skillUpdate = updateSkillScores(next.skills, activity.skills, increment);
    next.skills = skillUpdate.skills;
    next.factors.skills = round(next.factors.skills + skillUpdate.averageGain * 0.8);
    next.factors.consistency = round(next.factors.consistency + 1);
    if (activity.kind === 'assessment') next.factors.problemSolving = round(next.factors.problemSolving + 2.5);
    if (activity.kind === 'project') {
      next.factors.projects = round(next.factors.projects + 5);
      next.factors.problemSolving = round(next.factors.problemSolving + 1.5);
      if (activity.project && !next.projects.some((project) => project.id === activity.project?.id)) {
        next.projects.push({ ...activity.project, technologies: [...activity.project.technologies], skills: [...activity.project.skills] });
      }
    }
    if (activity.skills.some((skill) => ['communication', 'presentation', 'writing'].some((word) => normalized(skill).includes(word)))) {
      next.factors.communication = round(next.factors.communication + 2);
    }
    const status: EvidenceStatus = activity.kind === 'assessment' ? 'Assessment-based' : activity.kind === 'project' && activity.project?.githubUrl ? 'Repository-based' : 'Activity-based';
    const evidenceId = `evidence-${slug(activity.id)}`;
    next.evidence.push(newEvidence(evidenceId, activity.title, activity.skills, status, activity.id));
    next.completed.push(activity.id);
    next.xp = state.xp + reward;
    reason = `Completed ${activity.kind} activity. ${skillUpdate.averageGain > 0 ? `Practiced ${activity.skills.join(', ')} and added activity-based evidence.` : 'Added activity-based evidence.'}`;
  }
  const previousActivityDate = state.history.map(event => event.date.slice(0, 10)).sort().at(-1);
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  next.streak = previousActivityDate === today() ? Math.max(1, state.streak) : previousActivityDate === yesterday ? state.streak + 1 : 1;
  const afterReadiness = calculateReadiness(next);
  const eventId = isSimulation ? `simulation-stage-${activity.stage}-latest` : `activity-${slug(activity.id)}`;
  const event: ScoreEvent = { id: eventId, previous: beforeReadiness, current: afterReadiness, reason: eventReason(activity.title, beforeReadiness, afterReadiness, reason).slice(0, 500), date: new Date().toISOString() };
  if (isSimulation) {
    next.history = next.history.filter(item => item.id !== eventId);
    next.history.push(event);
  } else next.history.push(event);
  return next;
}

export function getLevel(xp: number): { level: number; name: string; next: number; progress: number } {
  const safeXP = Math.max(0, Number.isFinite(xp) ? xp : 0);
  const levels = [
    { level: 1, name: 'Explorer', start: 0, next: 100 },
    { level: 2, name: 'Builder', start: 100, next: 250 },
    { level: 3, name: 'Problem Solver', start: 250, next: 500 },
    { level: 4, name: 'Specialist', start: 500, next: 800 },
    { level: 5, name: 'Career Ready', start: 800, next: 1000 },
  ];
  const current = [...levels].reverse().find((entry) => safeXP >= entry.start) ?? levels[0];
  const progress = current.level === 5 ? 100 : round((safeXP - current.start) / (current.next - current.start) * 100);
  return { level: current.level, name: current.name, next: current.next, progress };
}

export function matchOpportunity(state: CareerState, opportunity: Opportunity): { score: number; strengths: string[]; missing: string[]; action: string } {
  const strengths: string[] = [];
  const missing: string[] = [];
  for (const required of opportunity.skills) {
    const skill = findSkill(state.skills, required);
    const demonstrated = evidenceFor(state, [required]).length > 0;
    if (skill && (skill.score >= 55 || demonstrated)) strengths.push(required);
    else missing.push(required);
  }
  const coverage = opportunity.skills.length ? strengths.length / opportunity.skills.length : 0;
  const score = round(coverage * 82 + Math.min(18, calculateReadiness(state) * 0.18));
  let action = 'Review the listing requirements and document one relevant piece of work before applying.';
  if (missing.some((skill) => ['git', 'github', 'git github'].some((word) => normalized(skill).includes(word)))) action = 'Publish one focused project repository with setup instructions and a clear README.';
  else if (missing.some((skill) => ['statistics', 'mathematics', 'probability'].some((word) => normalized(skill).includes(word)))) action = 'Complete a short statistics exercise and explain the result with its limitations.';
  else if (missing.some((skill) => ['machine learning', 'ml'].some((word) => normalized(skill).includes(word)))) action = 'Build a small ML baseline and document evaluation and error analysis.';
  else if (missing.length) action = `Practice ${missing[0]} in a small task, then add honest evidence to your profile.`;
  else action = 'Your current profile covers the listed skills; review eligibility and tailor a concise project summary.';
  return { score, strengths, missing, action };
}

export function rescuePlan(state: CareerState, reason: string): { day: number; title: string; description: string }[] {
  const target = state.profile.target || 'a career path you are exploring';
  const normalizedReason = normalized(reason);
  const firstTitle = normalizedReason.includes('career') ? 'Compare two paths' : normalizedReason.includes('project') ? 'Choose a small project question' : 'Make the next step concrete';
  const firstDescription = normalizedReason.includes('career')
    ? `Compare ${target} with one adjacent path using responsibilities, skills, and your current evidence—not a personality quiz.`
    : normalizedReason.includes('project')
      ? `Use your ${state.projects.length} existing project(s) as a starting point and define one small question that can be answered in a week.`
      : `Write down what feels stuck, then use your current ${target} goal as a working hypothesis rather than a permanent decision.`;
  const topGap = getGaps(state, target)[0];
  const weakest = [...state.skills].sort((a, b) => a.score - b.score)[0];
  return [
    { day: 1, title: firstTitle, description: firstDescription },
    { day: 2, title: 'Check your current evidence', description: `Review your ${state.skills.length} listed skills and ${state.evidence.length} evidence records; note one claim that needs stronger proof.` },
    { day: 3, title: `Practice ${topGap?.name ?? weakest?.name ?? 'a foundation'}`, description: topGap?.action ?? `Spend about ${Math.max(15, Math.round(state.profile.dailyHours * 30))} minutes practicing ${weakest?.name ?? 'a foundational skill'} and record a result.` },
    { day: 4, title: 'Build a tiny artifact', description: `Create a small notebook, code sample, or sketch related to ${topGap?.name ?? target}; keep the scope to one clear question.` },
    { day: 5, title: 'Try a career decision', description: 'Complete one career simulation decision and write down the trade-off you considered.' },
    { day: 6, title: 'Improve the proof', description: 'Add a concise explanation, limitations, and next step to one project so another person can review it.' },
    { day: 7, title: 'Review and choose one next move', description: `Compare this week's evidence with your ${target} goal. Keep, refine, or revisit the goal based on what you learned; no outcome is guaranteed.` },
  ];
}

export function mentorFallback(state: CareerState, question: string): string {
  const q = normalized(question);
  const readiness = calculateReadiness(state);
  const topGap = getGaps(state, state.profile.target)[0];
  const weakSkill = [...state.skills].sort((a, b) => a.score - b.score)[0];
  const projectNames = state.projects.slice(0, 2).map((project) => project.name);
  const evidenceTitles = state.evidence.slice(0, 3).map((entry) => entry.title);
  const evidenceContext = evidenceTitles.length ? `Current proof includes ${evidenceTitles.join(', ')}.` : 'You have not logged evidence records yet.';
  if (q.includes('readiness') || q.includes('score') || q.includes('low')) {
    const factors = state.factors;
    return `${state.profile.name}, your current estimated readiness for ${state.profile.target} is ${readiness}%. The largest weighted opportunity is ${factors.skills < factors.problemSolving ? 'skills' : factors.projects < factors.problemSolving ? 'project evidence' : 'problem-solving practice'} (${factors.skills}% skills, ${factors.projects}% projects, ${factors.problemSolving}% problem solving). ${evidenceContext} This is a planning indicator, not a job probability.`;
  }
  if (q.includes('project') || q.includes('build')) {
    return `${state.profile.name}, for your ${state.profile.target} goal, ${topGap?.action ?? 'build one small project tied to a question you care about.'} Your current project evidence is ${projectNames.length ? projectNames.join(' and ') : 'not yet recorded'}, so make the next artifact distinct and document its limitations.`;
  }
  if (q.includes('machine learning') || q.includes(' ml ') || q.includes('learn next') || q.includes('what should i learn')) {
    const ml = findSkill(state.skills, 'Machine Learning')?.score;
    return `${state.profile.name}, Machine Learning is currently ${ml ?? 0}% in your profile. Your next target-aligned gap is ${topGap?.name ?? 'a project that demonstrates the next skill'}: ${topGap?.action ?? 'choose a focused task and record assessment-based evidence.'} With ${state.profile.dailyHours} learning hour(s) per day, start with one short practice session rather than adding several courses. ${evidenceContext}`;
  }
  if (q.includes('career') || q.includes('closest') || q.includes('fit')) {
    return `Based on your current profile, ${state.profile.target} is the goal you are actively building toward—not a definitive fit verdict. Your evidence includes ${evidenceContext} Current readiness is ${readiness}%, and ${topGap?.name ?? 'the next project'} is a useful way to gather more signal. You can compare another path through its responsibilities and required skills before deciding.`;
  }
  return `${state.profile.name}, you are a ${state.profile.year} ${state.profile.degree} ${state.profile.branch} student targeting ${state.profile.target}. ${weakSkill ? `${weakSkill.name} is your lowest listed skill at ${weakSkill.score}%.` : 'No skills are listed yet.'} ${topGap ? `A concrete next action is: ${topGap.action}` : 'Your listed foundational skills currently meet the engine’s first-pass thresholds; strengthen them with assessable work.'} ${evidenceContext} These estimates summarize your logged evidence and do not guarantee employment.`;
}

/** The AI/ML path keeps its curated six-level plan; other paths use their actual foundations and skills. */
export function getRoadmap(state: CareerState): RoadmapLevel[] {
  const career = careers.find(c => c.name === state.profile.target);
  if (normalized(state.profile.target) === 'i m exploring') {
    const foundations = ['Career Knowledge', 'Programming', 'Problem Solving', 'Data Analysis', 'Projects', 'Communication'];
    return ['Career Discovery', 'Programming Foundations', 'Practical Problem Solving', 'Data Exploration', 'A Small Portfolio Project', 'Reflect + Choose Your Next Direction'].map((title, index) => ({
      id: `exploring-l${index + 1}`, title, subtitle: 'Build transferable evidence while you explore possible directions.', hours: 16 + index * 3, skills: [foundations[index]],
      tasks: [
        { id: `exploring-l${index + 1}-task`, title: `Explore ${foundations[index]} through a small example`, type: 'Task', skill: foundations[index] },
        { id: `exploring-l${index + 1}-project`, title: 'Create a small artifact and document what you enjoyed', type: 'Project', skill: foundations[index] },
        { id: `exploring-l${index + 1}-assessment`, title: 'Check and explain your learning', type: 'Assessment', skill: foundations[index] },
      ],
    }));
  }
  if (!career || career.id === 'ai-ml-engineer') return roadmap;
  const titles = ['Core Foundations', 'Essential Tools', 'Applied Practice', 'Domain Reasoning', 'Real-world Projects', 'Portfolio + Opportunity Readiness'];
  return titles.map((title, index) => {
    const skill = career.skills[Math.min(index, career.skills.length - 1)];
    const secondary = career.skills[(index + 1) % career.skills.length];
    const prefix = `${career.id}-l${index + 1}`;
    return {
      id: prefix, title, subtitle: index === 0 ? career.foundations.slice(0, 2).join(' · ') : `Build practical ${skill} evidence for ${career.name}.`,
      hours: [18, 24, 22, 32, 38, 20][index], skills: [skill, secondary],
      tasks: [
        { id: `${prefix}-task`, title: `Practice ${skill} in a focused example`, type: 'Task', skill },
        { id: `${prefix}-project`, title: career.projects[index % career.projects.length], type: 'Project', skill },
        { id: `${prefix}-assessment`, title: `Explain and check your ${skill} reasoning`, type: 'Assessment', skill },
      ],
    };
  });
}
