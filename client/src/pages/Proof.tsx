import { useState, type FormEvent } from 'react';
import { ArrowDownToLine, ArrowUpRight, Check, CircleAlert, Clock3, ExternalLink, FileCode2, Github, Plus, Search, ShieldCheck, Sparkles, UploadCloud } from 'lucide-react';
import { toast } from 'sonner';
import { calculateReadiness, getGaps, getRoadmap } from '@shared/careerEngine';
import type { EvidenceStatus, Project, Skill } from '@shared/careerTypes';
import { useCareer } from '@/contexts/CareerContext';
import { Btn, Card, CardHead, Empty, Field, Modal, Pill, Progress } from '@/components/career/UI';
import { trpc } from '@/lib/trpc';
import '../proof.css';

type SkillLevel = Skill['level'];
type ProjectDraft = {
  name: string;
  description: string;
  technologies: string;
  role: string;
  githubUrl: string;
  demoUrl: string;
  type: string;
  date: string;
  skills: string;
};
type RepositoryInfo = {
  name: string;
  description: string;
  languages: string[];
  url: string;
  updatedAt: string;
  readme: string;
  source: 'github' | 'manual';
};

const levelScores: Record<SkillLevel, number> = { Beginner: 35, Intermediate: 65, Advanced: 85 };
const isoToday = () => new Date().toISOString().slice(0, 10);
const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const makeUuid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
const listFrom = (value: string) => [...new Set(value.split(/[\n,]/).map(item => item.trim()).filter(Boolean))].slice(0, 30);

function safeExternalUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

function suggestedSkills(description: string, technologies: string[]): string[] {
  const text = `${description} ${technologies.join(' ')}`.toLowerCase();
  const known = [
    'Python', 'JavaScript', 'TypeScript', 'React', 'Node.js', 'HTML', 'CSS', 'SQL', 'Git/GitHub',
    'Docker', 'Cloud', 'Machine Learning', 'Data Analysis', 'Statistics', 'Pandas', 'scikit-learn',
    'API Development', 'Problem Solving', 'Communication', 'Data Visualization',
  ];
  return [...new Set([...technologies, ...known.filter(skill => text.includes(skill.toLowerCase()))])].slice(0, 15);
}

function matchesSkill(evidenceSkills: string[], skillName: string): boolean {
  const wanted = normalize(skillName);
  return evidenceSkills.some(name => {
    const candidate = normalize(name);
    if (candidate === wanted) return true;
    if (wanted === 'machine learning' && ['ml', 'ml fundamentals', 'machine learning fundamentals'].includes(candidate)) return true;
    if (wanted === 'problem solving' && ['problem solving skills', 'algorithms', 'coding challenge'].includes(candidate)) return true;
    if (wanted === 'mathematics' && ['math', 'statistics', 'probability'].includes(candidate)) return true;
    if (wanted === 'git github' && ['git', 'github'].includes(candidate)) return true;
    return false;
  });
}

function defaultProjectDraft(): ProjectDraft {
  return { name: '', description: '', technologies: '', role: '', githubUrl: '', demoUrl: '', type: 'Personal project', date: isoToday(), skills: '' };
}

export default function Proof() {
  const { state, update, activity, mode } = useCareer();
  const projectTasks = getRoadmap(state).flatMap(level => level.tasks).filter(task => task.type === 'Project');
  const [linkedTask, setLinkedTask] = useState(() => {
    const requested = new URLSearchParams(window.location.search).get('task') || '';
    return projectTasks.some(task => task.id === requested) && !state.completed.includes(requested) ? requested : '';
  });
  const [skillDialog, setSkillDialog] = useState(false);
  const [projectDialog, setProjectDialog] = useState(Boolean(linkedTask));
  const [skillName, setSkillName] = useState('');
  const [skillLevel, setSkillLevel] = useState<SkillLevel>('Beginner');
  const [skillError, setSkillError] = useState('');
  const [projectDraft, setProjectDraft] = useState<ProjectDraft>(defaultProjectDraft);
  const [projectError, setProjectError] = useState('');
  const [analysisNote, setAnalysisNote] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [repoInfo, setRepoInfo] = useState<RepositoryInfo | null>(null);
  const [repoError, setRepoError] = useState('');
  const analyzeProject = trpc.career.analyzeProject.useMutation();
  const fetchRepository = trpc.career.repository.useMutation();
  const readiness = calculateReadiness(state);
  const gaps = getGaps(state).slice(0, 4);

  function addSelfReportedSkill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = skillName.trim();
    if (!name) {
      setSkillError('Enter a skill name to continue.');
      return;
    }
    const normalizedName = normalize(name);
    if (state.skills.some(skill => normalize(skill.name) === normalizedName) && !window.confirm(`${name} is already listed. Update its self-reported score to ${levelScores[skillLevel]}%?`)) return;

    const score = levelScores[skillLevel];
    const eventId = makeUuid();
    const evidenceId = `self-reported-${eventId}`;
    const date = new Date().toISOString();
    update(previous => {
      const before = calculateReadiness(previous);
      const existing = previous.skills.find(skill => normalize(skill.name) === normalizedName);
      const oldScore = existing?.score ?? 0;
      const skills: Skill[] = existing
        ? previous.skills.map(skill => normalize(skill.name) === normalizedName
          ? { ...skill, score, level: skillLevel, lastPracticed: isoToday() }
          : skill)
        : [...previous.skills, { id: `skill-${eventId}`, name, score, level: skillLevel, lastPracticed: isoToday() }];
      const divisor = Math.max(1, existing ? previous.skills.length : skills.length);
      const skillFactor = Math.max(0, Math.min(100, Math.round(previous.factors.skills + (score - oldScore) / divisor)));
      const evidence = {
        id: evidenceId,
        title: `${name} · self-reported ${skillLevel.toLowerCase()} skill`,
        skills: [name],
        status: 'Self-reported' as EvidenceStatus,
        date: isoToday(),
        sourceId: evidenceId,
      };
      const next = {
        ...previous,
        skills,
        factors: { ...previous.factors, skills: skillFactor },
        evidence: [...previous.evidence, evidence],
      };
      const current = calculateReadiness(next);
      const event = {
        id: `self-reported-skill-${eventId}`,
        previous: before,
        current,
        reason: `Added ${name} as a self-reported ${skillLevel} skill at ${score}%. The skills factor moved from ${previous.factors.skills}% to ${skillFactor}%; no assessment or external verification was performed.`,
        date,
      };
      return { ...next, history: [...previous.history, event] };
    });
    setSkillName('');
    setSkillLevel('Beginner');
    setSkillError('');
    setSkillDialog(false);
    toast.success(`${name} added as self-reported evidence`);
  }

  async function submitProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProjectError('');
    setAnalysisNote('');
    const technologies = listFrom(projectDraft.technologies);
    const manualSkills = listFrom(projectDraft.skills);
    const rawGithub = projectDraft.githubUrl.trim();
    const rawDemo = projectDraft.demoUrl.trim();
    const githubUrl = rawGithub ? safeExternalUrl(rawGithub) : '';
    const demoUrl = rawDemo ? safeExternalUrl(rawDemo) : '';
    if (rawGithub && !githubUrl) {
      setProjectError('GitHub URL must use a valid http:// or https:// link.');
      return;
    }
    if (rawDemo && !demoUrl) {
      setProjectError('Demo URL must use a valid http:// or https:// link.');
      return;
    }
    if (!projectDraft.name.trim() || !projectDraft.description.trim()) {
      setProjectError('Add a project name and a short description.');
      return;
    }

    let detectedSkills = manualSkills;
    let source = 'manual fallback';
    try {
      const result = await analyzeProject.mutateAsync({ description: projectDraft.description.trim(), technologies, demo: mode === 'demo' });
      detectedSkills = [...new Set([...result.skills, ...manualSkills])].slice(0, 20);
      source = result.source;
    } catch {
      detectedSkills = [...new Set([...suggestedSkills(projectDraft.description, technologies), ...manualSkills])].slice(0, 20);
      source = 'manual fallback';
    }
    const id = `project-${makeUuid()}`;
    const project: Project = {
      id,
      name: projectDraft.name.trim(),
      description: projectDraft.description.trim(),
      technologies,
      role: projectDraft.role.trim() || 'Student contributor',
      githubUrl: githubUrl || '',
      demoUrl: demoUrl || '',
      type: projectDraft.type.trim() || 'Personal project',
      date: projectDraft.date || isoToday(),
      skills: detectedSkills,
    };
    activity({ id: linkedTask || id, kind: 'project', title: project.name, skills: detectedSkills, project });
    setLinkedTask('');
    setAnalysisNote(`Skills suggested by ${source}; scores and evidence remain estimates, not independent verification.`);
    setProjectDraft(defaultProjectDraft());
    setProjectDialog(false);
    toast.success('Project added to your proof wallet');
  }

  async function importRepository(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRepoError('');
    setRepoInfo(null);
    try {
      const result = await fetchRepository.mutateAsync({ url: repoUrl.trim() });
      setRepoInfo(result);
    } catch (error) {
      setRepoError(error instanceof Error ? error.message : 'Repository could not be loaded. Check the public GitHub URL and retry.');
    }
  }

  function saveRepositoryProject() {
    if (!repoInfo) return;
    const projectId = `project-${makeUuid()}`;
    const supportingSkills = [...new Set([...repoInfo.languages, 'Git/GitHub'])].slice(0, 20);
    const project: Project = {
      id: projectId,
      name: repoInfo.name,
      description: repoInfo.description || 'Public repository imported as supporting portfolio evidence; review the README and source directly.',
      technologies: repoInfo.languages,
      role: 'Repository contributor (self-described)',
      githubUrl: repoInfo.url,
      demoUrl: '',
      type: repoInfo.source === 'manual' ? 'Manual repository URL' : 'GitHub repository',
      date: repoInfo.updatedAt.slice(0, 10) || isoToday(),
      skills: supportingSkills,
    };
    if (state.projects.some(existing => existing.githubUrl === project.githubUrl)) {
      setRepoError('This repository is already in your portfolio.');
      return;
    }
    activity({ id: projectId, kind: 'project', title: `Repository evidence · ${repoInfo.name}`, skills: [], project });
    // Keep repository languages as supporting evidence only; do not award skill points from metadata alone.
    update(previous => ({
      ...previous,
      evidence: previous.evidence.map(entry => entry.sourceId === projectId
        ? { ...entry, skills: supportingSkills, status: repoInfo.source === 'manual' ? 'Self-reported' : 'Repository-based' }
        : entry),
    }));
    setRepoInfo(null);
    setRepoUrl('');
    setRepoError('');
    toast.success(repoInfo.source === 'manual' ? 'Repository URL saved as self-reported evidence. Metadata lookup was unavailable.' : 'Repository added as supporting evidence; no skill ratings were inferred from language metadata.');
  }

  return <div className="proof-page animate-in">
    <div className="proof-intro-row">
      <div className="proof-intro-copy">
        <span className="eyebrow"><ShieldCheck size={13}/> PROVE WHAT YOU CAN DO</span>
        <h1>My Proof</h1>
        <p>A skill passport built from your work and practice. Scores are CareerTwin estimates; repository signals support review and do not certify proficiency.</p>
      </div>
      <div className="proof-actions">
        <Btn variant="secondary" onClick={() => setSkillDialog(true)}><Plus size={15}/> Add a skill</Btn>
        <Btn onClick={() => { setProjectError(''); setProjectDialog(true); }}><UploadCloud size={15}/> Add a project</Btn>
      </div>
    </div>

    <div className="proof-summary-grid">
      <Card className="proof-summary-card"><span className="proof-summary-label">CAREER READINESS</span><strong>{readiness}<small>%</small></strong><p>{state.profile.target} · estimated indicator</p></Card>
      <Card className="proof-summary-card"><span className="proof-summary-label">SKILL RECORDS</span><strong>{state.skills.length}</strong><p>{state.evidence.length} evidence entries across your Twin</p></Card>
      <Card className="proof-summary-card"><span className="proof-summary-label">PORTFOLIO PROJECTS</span><strong>{state.projects.length}</strong><p>Projects you have chosen to document</p></Card>
    </div>

    <div className="two-column proof-wallet-layout">
      <Card className="proof-wallet-card">
        <CardHead icon={<Sparkles size={17}/>} title="Your skill wallet"/>
        <p className="proof-card-note">Scores summarize current profile signals; the evidence status beside each item tells you what supports it.</p>
        {state.skills.length ? <div className="proof-skill-list">{state.skills.map(skill => {
          const linked = state.evidence.filter(entry => matchesSkill(entry.skills, skill.name));
          const statuses = [...new Set(linked.map(entry => entry.status))];
          const hasMlProject = normalize(skill.name) === 'machine learning' && state.projects.some(project => project.skills.some(name => ['machine learning', 'ml', 'ml fundamentals'].includes(normalize(name))));
          return <article className="proof-skill-row" key={skill.id}>
            <div className="proof-skill-top"><div><h3>{skill.name}</h3><span className="proof-skill-level">{skill.level} · {linked.length} evidence item{linked.length === 1 ? '' : 's'}</span></div><strong>{skill.score}%</strong></div>
            <Progress value={skill.score}/>
            <div className="proof-status-line">
              {statuses.length ? statuses.map(status => <Pill key={status} tone={status === 'Self-reported' ? 'amber' : status === 'Repository-based' ? 'gray' : 'green'}>{status}</Pill>) : <Pill tone="gray">No evidence yet</Pill>}
              {hasMlProject && <span className="proof-verified-note">Project evidence recorded</span>}
            </div>
            {normalize(skill.name) === 'machine learning' && !hasMlProject && <div className="proof-gap-note"><CircleAlert size={14}/> No completed ML project is recorded yet. Simulation or self-reported evidence is not a substitute for a project.</div>}
          </article>;
        })}</div> : <Empty title="Start your skill passport" description="Add a self-reported skill, complete an activity, or document your first project." action={<Btn onClick={() => setSkillDialog(true)}><Plus size={14}/> Add a skill</Btn>}/>}</Card>

      <div className="proof-side-stack">
        <Card>
          <CardHead icon={<Search size={16}/>} title="Current evidence gaps"/>
          <p className="proof-card-note">A few focused projects can strengthen the evidence behind your target career.</p>
          {gaps.length ? <div className="proof-gap-list">{gaps.map((gap, index) => <div className="proof-gap-item" key={gap.name}><span className="priority-number">0{index + 1}</span><span><strong>{gap.name}</strong><small>{gap.reason}</small></span><span className="proof-gap-score">{gap.score}%<small>signal</small></span></div>)}</div> : <p className="proof-clear-state"><Check size={15}/> No priority gaps are currently surfaced by the readiness engine.</p>}
        </Card>
        <Card>
          <CardHead icon={<Github size={16}/>} title="Import repository evidence"/>
          <p className="proof-card-note">Read public repository details, languages, and README text as supporting context—not verified skill level.</p>
          <form className="proof-repo-form" onSubmit={importRepository}>
            <Field label="Public GitHub repository URL"><input type="url" value={repoUrl} onChange={event => setRepoUrl(event.target.value)} placeholder="https://github.com/owner/repository" required/></Field>
            <Btn disabled={fetchRepository.isPending || !repoUrl.trim()} variant="secondary" type="submit">{fetchRepository.isPending ? 'Reading repository…' : 'Review repository'}<ArrowUpRight size={14}/></Btn>
          </form>
          {repoError && <p className="inline-error" role="alert">{repoError}</p>}
          {repoInfo && <div className="proof-repo-preview">
            <div className="proof-repo-title"><span className="proof-repo-icon"><Github size={17}/></span><span><strong>{repoInfo.name}</strong><small>{repoInfo.description || 'No repository description provided'}</small></span></div>
            <div className="tag-list">{repoInfo.languages.length ? repoInfo.languages.map(language => <span className="tag" key={language}>{language}</span>) : <span className="proof-muted-inline">No language metadata returned</span>}</div>
            {repoInfo.updatedAt && <p className="proof-repo-updated"><Clock3 size={12}/> Updated {new Date(repoInfo.updatedAt).toLocaleDateString()}</p>}
            {repoInfo.readme && <details className="proof-readme"><summary>README excerpt</summary><pre>{repoInfo.readme.slice(0, 4_000)}</pre></details>}
            {repoInfo.source === 'manual' && <p className="inline-error">GitHub metadata lookup was unavailable. This is the URL you supplied, not a fetched or verified repository. Saving it creates self-reported evidence only.</p>}
            <p className="proof-repo-caveat">Repository metadata is supporting evidence only. It does not automatically change skill ratings or establish mastery.</p>
            <div className="proof-repo-actions"><a className="proof-inline-link" href={safeExternalUrl(repoInfo.url) ?? undefined} target="_blank" rel="noreferrer noopener">Open repository <ExternalLink size={12}/></a><Btn onClick={saveRepositoryProject}><Plus size={14}/> Save as project</Btn></div>
          </div>}
        </Card>
      </div>
    </div>

    <div className="section-title"><div><h2>Project portfolio</h2><p>Describe your contribution, tools, and the skills you want reviewers to notice.</p></div><Btn variant="secondary" onClick={() => { setProjectError(''); setProjectDialog(true); }}><Plus size={14}/> Add project</Btn></div>
    {state.projects.length ? <div className="proof-project-grid">{state.projects.map(project => {
      const github = safeExternalUrl(project.githubUrl);
      const demo = safeExternalUrl(project.demoUrl);
      return <Card className="proof-project-card" key={project.id}>
        <div className="proof-project-heading"><span className="proof-project-icon"><FileCode2 size={17}/></span><span><Pill tone={project.type === 'GitHub repository' ? 'gray' : 'purple'}>{project.type || 'Project'}</Pill><h3>{project.name}</h3></span></div>
        <p className="proof-project-description">{project.description}</p>
        {project.role && <p className="proof-project-role"><strong>Role</strong>{project.role}</p>}
        <div className="tag-list">{project.technologies.map(technology => <span className="tag" key={technology}>{technology}</span>)}</div>
        <div className="tag-list proof-demonstrated-skills">{project.skills.map(skill => <span className="tag" key={skill}>{skill}</span>)}</div>
        <div className="proof-project-foot"><span>{project.date ? new Date(project.date).toLocaleDateString() : 'Date not set'}</span><span className="proof-project-links">{github && <a href={github} target="_blank" rel="noreferrer noopener">GitHub <ExternalLink size={12}/></a>}{demo && <a href={demo} target="_blank" rel="noreferrer noopener">Demo <ExternalLink size={12}/></a>}</span></div>
        {project.githubUrl && <div className="proof-project-status"><Pill tone="gray">{project.type === 'Manual repository URL' ? 'Self-reported URL' : 'Repository-based'}</Pill><span>Supporting evidence · not externally verified</span></div>}
      </Card>;
    })}</div> : <Card><Empty title="Your portfolio starts here" description="Capture a project with its context and the skills you practiced. It will become activity-based evidence in your wallet." action={<Btn onClick={() => setProjectDialog(true)}><Plus size={14}/> Add your first project</Btn>}/></Card>}
    {analysisNote && <p className="proof-analysis-note"><Sparkles size={13}/>{analysisNote}</p>}

    <div className="section-title proof-timeline-heading"><div><h2>Evidence timeline</h2><p>Recent items that support the skill signals in your CareerTwin.</p></div><span className="proof-evidence-count">{state.evidence.length} records</span></div>
    {state.evidence.length ? <Card className="proof-timeline-card"><div className="proof-timeline">{[...state.evidence].sort((a, b) => b.date.localeCompare(a.date)).map(entry => <article className="proof-timeline-entry" key={entry.id}>
      <span className={`proof-timeline-marker ${entry.status === 'Self-reported' ? 'self' : entry.status === 'Repository-based' ? 'repo' : ''}`}/>
      <div className="proof-timeline-copy"><div className="proof-timeline-title"><h3>{entry.title}</h3><Pill tone={entry.status === 'Self-reported' ? 'amber' : entry.status === 'Repository-based' ? 'gray' : 'green'}>{entry.status}</Pill></div><div className="tag-list">{entry.skills.map(skill => <span className="tag" key={skill}>{skill}</span>)}</div><span className="proof-timeline-date">{new Date(entry.date).toLocaleDateString()}</span></div>
    </article>)}</div><div className="proof-honesty-note"><ShieldCheck size={15}/><span>CareerTwin distinguishes self-reported, activity-based, assessment-based, and repository-based evidence. None is labeled externally verified here.</span></div></Card> : <Card><Empty title="No evidence logged yet" description="Add a skill or project to begin building a transparent evidence trail."/></Card>}

    <Modal open={skillDialog} onClose={() => setSkillDialog(false)} title="Add a skill" description="This is a self-reported starting point. It is not independently assessed or externally verified.">
      <form className="proof-modal-form" onSubmit={addSelfReportedSkill}>
        <Field label="Skill name"><input value={skillName} onChange={event => { setSkillName(event.target.value); setSkillError(''); }} placeholder="e.g. Python, Statistics, UI design" autoFocus maxLength={120} required/></Field>
        <Field label="Current level"><select value={skillLevel} onChange={event => setSkillLevel(event.target.value as SkillLevel)}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></Field>
        <div className="proof-score-preview"><span>Starting score</span><strong>{levelScores[skillLevel]}%</strong><small>Based on your self-reported level</small></div>
        {skillError && <p className="inline-error" role="alert">{skillError}</p>}
        <div className="modal-actions"><Btn type="button" variant="secondary" onClick={() => setSkillDialog(false)}>Cancel</Btn><Btn type="submit">Add self-reported skill <Check size={15}/></Btn></div>
      </form>
    </Modal>

    <Modal open={projectDialog} onClose={() => setProjectDialog(false)} title="Add a portfolio project" description="Capture what you built and the skills you used. Suggested skills are evidence prompts, not a credential.">
      <form className="proof-modal-form" onSubmit={submitProject}>
        <div className="form-grid">
          <Field label="Project name"><input value={projectDraft.name} onChange={event => setProjectDraft(draft => ({ ...draft, name: event.target.value }))} placeholder="Customer churn analysis" required maxLength={160}/></Field>
          <Field label="Project type"><input value={projectDraft.type} onChange={event => setProjectDraft(draft => ({ ...draft, type: event.target.value }))} placeholder="Academic, personal, research…" maxLength={80}/></Field>
          <Field label="Description"><textarea className="proof-description-input" value={projectDraft.description} onChange={event => setProjectDraft(draft => ({ ...draft, description: event.target.value }))} placeholder="What problem did you work on? What did you build or learn?" required rows={4} maxLength={2_000}/></Field>
          <Field label="Technologies (comma separated)"><input value={projectDraft.technologies} onChange={event => setProjectDraft(draft => ({ ...draft, technologies: event.target.value }))} placeholder="Python, Pandas, scikit-learn"/></Field>
          <Field label="Your role"><input value={projectDraft.role} onChange={event => setProjectDraft(draft => ({ ...draft, role: event.target.value }))} placeholder="Student developer, team lead…" maxLength={160}/></Field>
          <Field label="Date"><input type="date" value={projectDraft.date} onChange={event => setProjectDraft(draft => ({ ...draft, date: event.target.value }))}/></Field>
          <Field label="GitHub URL (optional)"><input type="url" value={projectDraft.githubUrl} onChange={event => setProjectDraft(draft => ({ ...draft, githubUrl: event.target.value }))} placeholder="https://github.com/you/project"/></Field>
          <Field label="Demo URL (optional)"><input type="url" value={projectDraft.demoUrl} onChange={event => setProjectDraft(draft => ({ ...draft, demoUrl: event.target.value }))} placeholder="https://your-demo.example"/></Field>
          <Field label="Skills demonstrated (comma separated)"><input value={projectDraft.skills} onChange={event => setProjectDraft(draft => ({ ...draft, skills: event.target.value }))} placeholder="Machine Learning, Data Analysis"/></Field>
        </div>
        <p className="proof-form-assist"><Sparkles size={13}/> The project description and technologies are analyzed for possible skills; you can add your own skill names above.</p>
        {projectError && <p className="inline-error" role="alert">{projectError}</p>}
        <div className="modal-actions"><Btn type="button" variant="secondary" onClick={() => setProjectDialog(false)}>Cancel</Btn><Btn type="submit" disabled={analyzeProject.isPending}>{analyzeProject.isPending ? 'Analyzing project…' : 'Analyze & add project'}<ArrowDownToLine size={15}/></Btn></div>
      </form>
    </Modal>
  </div>;
}
