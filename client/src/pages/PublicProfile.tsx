import { useMemo } from 'react';
import { useRoute, Link } from 'wouter';
import { ArrowUpRight, BriefcaseBusiness, Check, Clock3, ExternalLink, FileCode2, ShieldCheck, Sparkles, Trophy } from 'lucide-react';
import { calculateReadiness, createDemo } from '@shared/careerEngine';
import type { EvidenceStatus, Factors, Project, Skill } from '@shared/careerTypes';
import { Brand, Card, CardHead, Pill, Progress } from '@/components/career/UI';
import { trpc } from '@/lib/trpc';
import NotFound from '@/pages/NotFound';
import '../proof.css';

type PublicSnapshot = {
  profile: { name: string; target: string };
  skills: Array<Pick<Skill, 'id' | 'name' | 'score' | 'level'>>;
  projects: Array<Pick<Project, 'id' | 'name' | 'description' | 'technologies' | 'role' | 'githubUrl' | 'demoUrl' | 'type' | 'date' | 'skills'>>;
  evidence: Array<{ id: string; title: string; skills: string[]; status: EvidenceStatus; date: string }>;
  readiness: number;
  achievements: string[];
};

function safeExternalUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    return ['https:', 'http:'].includes(parsed.protocol) && !parsed.username && !parsed.password ? parsed.href : null;
  } catch {
    return null;
  }
}

function getMilestones(snapshot: PublicSnapshot): string[] {
  const milestones: string[] = [...snapshot.achievements];
  if (snapshot.projects.length > 0) milestones.push(`${snapshot.projects.length} portfolio project${snapshot.projects.length === 1 ? '' : 's'} documented`);
  if (snapshot.evidence.length > 0) milestones.push(`${snapshot.evidence.length} evidence record${snapshot.evidence.length === 1 ? '' : 's'} collected`);
  if (snapshot.evidence.some(entry => entry.status === 'Assessment-based')) milestones.push('Assessment-based evidence recorded');
  if (snapshot.evidence.some(entry => entry.status === 'Repository-based')) milestones.push('Repository-based supporting evidence recorded');
  if (!milestones.length) milestones.push('CareerTwin profile created');
  return [...new Set(milestones)].slice(0, 5);
}

function PublicPortfolio({ snapshot, isDemo }: { snapshot: PublicSnapshot; isDemo: boolean }) {
  const readiness = snapshot.readiness;
  const milestones = getMilestones(snapshot);
  return <div className="public-profile-content animate-in">
    <div className="public-profile-header">
      <div><span className="eyebrow"><ShieldCheck size={13}/> SHAREABLE CAREER PROFILE</span><h1>{snapshot.profile.name || 'CareerTwin profile'}</h1><p>{snapshot.profile.target ? `Building evidence toward ${snapshot.profile.target}.` : 'A snapshot of skills, projects, and career evidence.'}</p></div>
      <div className="public-readiness"><span>CAREER READINESS</span><strong>{readiness}<small>%</small></strong><small>Estimated indicator</small></div>
    </div>
    {isDemo && <div className="public-demo-notice"><Sparkles size={15}/><span><strong>Static demo profile</strong> · This is the fixed Ananya Ray sample and does not include edits from a private demo workspace.</span></div>}
    <div className="public-privacy-note"><ShieldCheck size={15}/><span>Shared career snapshot only. Education, account email, location, and learning preferences are not displayed. These scores are estimates, not verified credentials.</span></div>

    <div className="public-profile-grid">
      <Card className="public-section-card"><CardHead icon={<Sparkles size={17}/>} title="Skills"/><p className="proof-card-note">Skill scores and levels summarize the shared CareerTwin record; see the evidence labels before interpreting them.</p>
        {snapshot.skills.length ? <div className="public-skill-list">{snapshot.skills.map(skill => {
          const linked = snapshot.evidence.filter(entry => entry.skills.some(name => name.trim().toLowerCase() === skill.name.trim().toLowerCase()));
          return <article className="public-skill-row" key={skill.id}><div className="proof-skill-top"><div><h3>{skill.name}</h3><span className="proof-skill-level">{skill.level} · {linked.length} evidence item{linked.length === 1 ? '' : 's'}</span></div><strong>{skill.score}%</strong></div><Progress value={skill.score}/></article>;
        })}</div> : <p className="proof-empty-line">No skills were included in this shared snapshot.</p>}
      </Card>

      <Card className="public-section-card"><CardHead icon={<Trophy size={17}/>} title="Achievements & milestones"/><p className="proof-card-note">Summarized from visible projects and evidence; these are not external awards or certificates.</p><div className="profile-achievement-list">{milestones.map(milestone => <div className="profile-achievement" key={milestone}><span className="profile-achievement-mark"><Check size={15}/></span><span><strong>{milestone}</strong><small>Derived from the shared profile snapshot</small></span></div>)}</div><p className="public-milestone-disclaimer">CareerTwin milestones describe logged activity only and are not independently verified.</p></Card>
    </div>

    <div className="section-title"><div><h2>Projects</h2><p>Portfolio entries included with this profile.</p></div><span className="proof-evidence-count">{snapshot.projects.length} projects</span></div>
    {snapshot.projects.length ? <div className="proof-project-grid">{snapshot.projects.map(project => {
      const github = safeExternalUrl(project.githubUrl);
      const demo = safeExternalUrl(project.demoUrl);
      return <Card className="proof-project-card" key={project.id}><div className="proof-project-heading"><span className="proof-project-icon"><FileCode2 size={17}/></span><span><Pill tone={project.type === 'GitHub repository' ? 'gray' : 'purple'}>{project.type || 'Project'}</Pill><h3>{project.name}</h3></span></div><p className="proof-project-description">{project.description}</p>{project.role && <p className="proof-project-role"><strong>Role</strong>{project.role}</p>}{project.technologies.length > 0 && <div className="tag-list">{project.technologies.map(technology => <span className="tag" key={technology}>{technology}</span>)}</div>}<div className="tag-list proof-demonstrated-skills">{project.skills.map(skill => <span className="tag" key={skill}>{skill}</span>)}</div><div className="proof-project-foot"><span>{project.date ? new Date(project.date).toLocaleDateString() : 'Date not set'}</span><span className="proof-project-links">{github && <a href={github} target="_blank" rel="noreferrer noopener">GitHub <ExternalLink size={12}/></a>}{demo && <a href={demo} target="_blank" rel="noreferrer noopener">Demo <ExternalLink size={12}/></a>}</span></div>{project.githubUrl && <div className="proof-project-status"><Pill tone="gray">Repository-based</Pill><span>Supporting evidence · not verified</span></div>}</Card>;
    })}</div> : <Card><p className="proof-empty-line">No projects are included in this shared snapshot.</p></Card>}

    <div className="section-title"><div><h2>Evidence</h2><p>Evidence labels describe how the record was added—not a guarantee of proficiency.</p></div><span className="proof-evidence-count">{snapshot.evidence.length} records</span></div>
    {snapshot.evidence.length ? <Card className="proof-timeline-card"><div className="proof-timeline">{[...snapshot.evidence].sort((a, b) => b.date.localeCompare(a.date)).map(entry => <article className="proof-timeline-entry" key={entry.id}><span className={`proof-timeline-marker ${entry.status === 'Self-reported' ? 'self' : entry.status === 'Repository-based' ? 'repo' : ''}`}/><div className="proof-timeline-copy"><div className="proof-timeline-title"><h3>{entry.title}</h3><Pill tone={entry.status === 'Self-reported' ? 'amber' : entry.status === 'Repository-based' ? 'gray' : 'green'}>{entry.status}</Pill></div><div className="tag-list">{entry.skills.map(skill => <span className="tag" key={skill}>{skill}</span>)}</div><span className="proof-timeline-date"><Clock3 size={12}/>{new Date(entry.date).toLocaleDateString()}</span></div></article>)}</div></Card> : <Card><p className="proof-empty-line">No evidence records are included in this shared snapshot.</p></Card>}

    <footer className="public-profile-footer"><Brand small/><span>Evidence for a future—not a prediction of one.</span></footer>
  </div>;
}

function ProfileNotFound() {
  return <NotFound/>;
}

export default function PublicProfile() {
  const [, params] = useRoute('/profile/:slug');
  const slug = params?.slug ?? '';
  const isDemo = slug.toLowerCase() === 'ananya';
  const validSlug = /^[A-Za-z0-9_-]{24,48}$/.test(slug);
  const demo = useMemo(() => createDemo(), []);
  const publicQuery = trpc.career.publicProfile.useQuery({ slug: slug || 'invalid-demo-slug-000000000000000000' }, {
    enabled: validSlug && !isDemo,
    retry: 1,
    refetchOnWindowFocus: false,
  });

  if (!slug || (!isDemo && !validSlug)) return <ProfileNotFound/>;
  if (!isDemo && publicQuery.isLoading) {
    return <main className="public-profile-shell"><div className="public-profile-topbar"><Link href="/" aria-label="CareerTwin home"><Brand/></Link></div><div className="public-state-card"><div className="loading-state"><span className="loading-spinner"/>Loading shared profile…</div></div></main>;
  }
  if (!isDemo && publicQuery.isError) {
    return <main className="public-profile-shell"><div className="public-profile-topbar"><Link href="/" aria-label="CareerTwin home"><Brand/></Link></div><Card className="public-state-card"><div className="public-state-icon"><ShieldCheck size={22}/></div><span className="eyebrow">PUBLIC CAREERTWIN</span><h1>We couldn’t load this profile</h1><p>Check your connection and retry. The link may also be temporarily unavailable.</p><button className="btn btn-secondary" onClick={() => { void publicQuery.refetch(); }}>Retry <ArrowUpRight size={15}/></button></Card></main>;
  }
  if (!isDemo && publicQuery.isSuccess && publicQuery.data === null) return <ProfileNotFound/>;
  if (!isDemo && !publicQuery.data) return <ProfileNotFound/>;

  const source = publicQuery.data;
  if (!isDemo && !source) return <ProfileNotFound/>;
  const snapshot: PublicSnapshot = isDemo
    ? {
      profile: { name: demo.profile.name, target: demo.profile.target },
      skills: demo.skills.map(({ id, name, score, level }) => ({ id, name, score, level })),
      projects: demo.projects.map(({ id, name, description, technologies, role, githubUrl, demoUrl, type, date, skills }) => ({ id, name, description, technologies, role, githubUrl, demoUrl, type, date, skills })),
      evidence: demo.evidence.map(({ id, title, skills, status, date }) => ({ id, title, skills, status, date })),
      readiness: calculateReadiness(demo),
      achievements: ['2 portfolio projects documented', 'Assessment-based evidence recorded'],
    }
    : source!;
  return <main className="public-profile-shell"><div className="public-profile-topbar"><Link href="/" aria-label="CareerTwin home"><Brand/></Link><span>Public profile</span></div><PublicPortfolio snapshot={snapshot} isDemo={isDemo}/></main>;
}
