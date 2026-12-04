import { useEffect, useState, type FormEvent } from 'react';
import { ArrowUpRight, BriefcaseBusiness, Check, Copy, Dna, ExternalLink, Flame, GraduationCap, LockKeyhole, Save, Share2, ShieldCheck, Sparkles, Trophy, Zap } from 'lucide-react';
import { toast } from 'sonner';
import type { Profile as ProfileData, Project } from '@shared/careerTypes';
import { getDNA, getLevel, calculateReadiness } from '@shared/careerEngine';
import { useCareer } from '@/contexts/CareerContext';
import { Btn, Card, CardHead, DNAChart, Field, Modal, Pill, Progress } from '@/components/career/UI';
import { trpc } from '@/lib/trpc';
import '../proof.css';

function commaList(value: string): string[] {
  return [...new Set(value.split(/[\n,]/).map(item => item.trim()).filter(Boolean))].slice(0, 40);
}

function safeExternalUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    return ['https:', 'http:'].includes(parsed.protocol) && !parsed.username && !parsed.password ? parsed.href : null;
  } catch {
    return null;
  }
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to a temporary input for browsers without clipboard permission.
  }
  const input = document.createElement('textarea');
  input.value = text;
  input.setAttribute('readonly', '');
  input.style.position = 'fixed';
  input.style.opacity = '0';
  document.body.appendChild(input);
  input.select();
  const copied = document.execCommand('copy');
  input.remove();
  return copied;
}

function activityAchievement(id: string): string {
  const key = id.toLowerCase();
  if (key.startsWith('simulation-')) return 'Career simulation decision logged';
  if (key.startsWith('mission-')) return 'Daily mission completed';
  if (key.startsWith('assessment-')) return 'Assessment completed';
  if (key.startsWith('project-')) return 'Portfolio project added';
  if (key.startsWith('task-') || key.includes('roadmap')) return 'Roadmap step completed';
  if (key.startsWith('revival-')) return 'Skill revival completed';
  if (key.startsWith('rescue-')) return 'Career rescue plan step completed';
  if (key.startsWith('demo-')) return 'CareerTwin activity completed';
  return key.replace(/[-_]+/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
}

function ProjectLinks({ project }: { project: Project }) {
  const github = safeExternalUrl(project.githubUrl);
  const demo = safeExternalUrl(project.demoUrl);
  return <span className="profile-project-links">{github && <a href={github} target="_blank" rel="noreferrer noopener">GitHub <ExternalLink size={12}/></a>}{demo && <a href={demo} target="_blank" rel="noreferrer noopener">Live demo <ExternalLink size={12}/></a>}</span>;
}

export default function Profile() {
  const { state, ready, mode, user, saveProfile, login } = useCareer();
  const [draft, setDraft] = useState<ProfileData>(() => ({ ...state.profile, careers: [...state.profile.careers], interests: [...state.profile.interests] }));
  const [saved, setSaved] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [demoLinkOpen, setDemoLinkOpen] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareLink, setShareLink] = useState('');
  const share = trpc.career.share.useMutation();
  const dna = getDNA(state);
  const level = getLevel(state.xp);
  const readiness = calculateReadiness(state);

  useEffect(() => {
    setDraft({ ...state.profile, careers: [...state.profile.careers], interests: [...state.profile.interests] });
  }, [state.profile]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    saveProfile({ ...draft, name: draft.name.trim(), careers: [...new Set(draft.careers)], interests: [...new Set(draft.interests)] });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2600);
  }

  async function copyDemoLink() {
    const link = `${window.location.origin}/profile/ananya`;
    setShareLink(link);
    const copied = await copyText(link);
    toast[copied ? 'success' : 'error'](copied ? 'Static demo profile link copied' : 'Copy failed. Select the link below to copy it.');
    setDemoLinkOpen(false);
  }

  async function confirmAccountShare() {
    if (!user) {
      setConsentOpen(false);
      login();
      return;
    }
    setShareBusy(true);
    try {
      const result = await share.mutateAsync({ state });
      const link = `${window.location.origin}/profile/${result.slug}`;
      setShareLink(link);
      const copied = await copyText(link);
      toast[copied ? 'success' : 'info'](copied ? 'Shareable profile created and link copied' : 'Profile created. Copy the share link shown on this page.');
      setConsentOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not create your public profile. Please retry.');
    } finally {
      setShareBusy(false);
    }
  }

  const achievementNames = [...new Set(state.completed.slice(-6).reverse().map(activityAchievement))];
  const onInput = (key: keyof ProfileData, value: string | number) => setDraft(previous => ({ ...previous, [key]: value }));

  return <div className="profile-page animate-in">
    <div className="proof-intro-row">
      <div className="proof-intro-copy">
        <span className="eyebrow"><Dna size={13}/> YOUR CAREER, IN MOTION</span>
        <h1>My CareerTwin</h1>
        <p>Your profile, estimated readiness, evidence, and Career DNA in one place. Update the details that guide your next steps.</p>
      </div>
      <div className="proof-actions">
        {mode === 'demo' ? <Btn variant="secondary" onClick={() => setDemoLinkOpen(true)}><Share2 size={15}/> Share demo profile</Btn> : <Btn variant="secondary" onClick={() => { setShareLink(''); setConsentOpen(true); }}><Share2 size={15}/> Share profile</Btn>}
      </div>
    </div>

    <div className="profile-hero-grid">
      <Card className="profile-identity-card">
        <div className="profile-avatar">{state.profile.name.split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase() || 'CT'}</div>
        <div className="profile-identity-copy"><Pill>{state.profile.target || 'Exploring careers'}</Pill><h2>{state.profile.name || 'CareerTwin member'}</h2><p>{[state.profile.degree, state.profile.year, state.profile.branch].filter(Boolean).join(' · ') || 'Add your education details below'}</p><span><GraduationCap size={14}/>{state.profile.college || 'College not added'}</span></div>
        <div className="profile-readiness"><span>CAREER READINESS</span><strong>{readiness}<small>%</small></strong><small>Estimated indicator</small></div>
      </Card>
      <Card className="profile-progress-card">
        <CardHead icon={<Trophy size={17}/>} title="Progress & momentum"/>
        <div className="profile-progress-metrics"><div><span><Zap size={14}/>XP</span><strong>{state.xp}</strong><small>Level {level.level} · {level.name}</small></div><div><span><Flame size={14}/>STREAK</span><strong>{state.streak}<small> days</small></strong><small>Learning momentum</small></div><div><span><BriefcaseBusiness size={14}/>PROJECTS</span><strong>{state.projects.length}</strong><small>Portfolio entries</small></div></div>
        <div className="profile-xp-line"><div><span>Progress to next level</span><strong>{state.xp} / {level.next} XP</strong></div><Progress value={level.progress}/></div>
        <p className="profile-estimate-note">Readiness is a planning signal based on recorded skills and activity—not a probability of employment or a validated assessment.</p>
      </Card>
    </div>

    <div className="two-column profile-dna-layout">
      <Card className="dna-card profile-dna-card"><CardHead icon={<Dna size={17}/>} title="Your Career DNA"/><DNAChart state={state} full/><p className="chart-footnote"><i/>CareerTwin estimated readiness indicators · not scientifically validated</p></Card>
      <Card className="profile-dna-details"><CardHead icon={<Sparkles size={17}/>} title="What shapes your DNA"/><p className="proof-card-note">Each indicator is an estimate that responds to the profile and evidence you record.</p><div className="profile-dna-indicators">{dna.map(indicator => <div className="profile-dna-row" key={indicator.name}><div className="profile-dna-label"><strong>{indicator.name}</strong><span>{indicator.score}%</span></div><Progress value={indicator.score}/><p>{indicator.explanation}</p></div>)}</div></Card>
    </div>

    <div className="section-title"><div><h2>Edit profile</h2><p>These details personalize your private CareerTwin and recommendations.</p></div></div>
    <Card className="profile-edit-card">
      <form onSubmit={onSubmit}>
        <div className="form-grid">
          <Field label="Name"><input value={draft.name} onChange={event => onInput('name', event.target.value)} maxLength={120} required/></Field>
          <Field label="College"><input value={draft.college} onChange={event => onInput('college', event.target.value)} maxLength={200}/></Field>
          <Field label="Degree"><input value={draft.degree} onChange={event => onInput('degree', event.target.value)} maxLength={120}/></Field>
          <Field label="Year"><input value={draft.year} onChange={event => onInput('year', event.target.value)} maxLength={80}/></Field>
          <Field label="Branch"><input value={draft.branch} onChange={event => onInput('branch', event.target.value)} maxLength={120}/></Field>
          <Field label="Target career"><input value={draft.target} onChange={event => onInput('target', event.target.value)} maxLength={160} placeholder="I'm exploring"/></Field>
          <Field label="Other career interests (comma separated)"><input value={draft.careers.join(', ')} onChange={event => setDraft(previous => ({ ...previous, careers: commaList(event.target.value) }))} placeholder="Software Engineer, Data Scientist"/></Field>
          <Field label="Topics you are interested in (comma separated)"><input value={draft.interests.join(', ')} onChange={event => setDraft(previous => ({ ...previous, interests: commaList(event.target.value) }))} placeholder="AI, robotics, accessibility"/></Field>
          <Field label="Learning hours per day"><input type="number" min={0} max={24} step={0.5} value={draft.dailyHours} onChange={event => onInput('dailyHours', Math.max(0, Math.min(24, Number(event.target.value) || 0)))}/></Field>
          <Field label="Learning style"><input value={draft.learningStyle} onChange={event => onInput('learningStyle', event.target.value)} maxLength={120}/></Field>
          <Field label="Preferred work environment"><input value={draft.environment} onChange={event => onInput('environment', event.target.value)} maxLength={120}/></Field>
          <Field label="Location preference"><input value={draft.location} onChange={event => onInput('location', event.target.value)} maxLength={160}/></Field>
          <Field label="Internship preference"><input value={draft.internship} onChange={event => onInput('internship', event.target.value)} maxLength={120}/></Field>
        </div>
        <div className="profile-save-row">{saved && <span className="inline-success"><Check size={14}/> Profile saved</span>}<Btn type="submit"><Save size={15}/> Save profile</Btn></div>
      </form>
    </Card>

    <div className="two-column profile-records-grid">
      <Card><CardHead icon={<Sparkles size={17}/>} title="Skills & evidence"/><p className="proof-card-note">Self-reported claims are identified honestly; evidence records show what supports each skill.</p>{state.skills.length ? <div className="profile-compact-list">{state.skills.map(skill => <div className="profile-compact-skill" key={skill.id}><span><strong>{skill.name}</strong><small>{skill.level} · {state.evidence.filter(entry => entry.skills.some(item => item.toLowerCase() === skill.name.toLowerCase())).length} evidence item(s)</small></span><strong>{skill.score}%</strong><Progress value={skill.score}/></div>)}</div> : <p className="proof-empty-line">No skills recorded yet.</p>}<div className="profile-record-foot"><ShieldCheck size={14}/>{state.evidence.length} evidence records · no external verification is implied</div></Card>
      <Card><CardHead icon={<Trophy size={17}/>} title="Achievements & milestones"/><p className="proof-card-note">Completed CareerTwin activities and portfolio milestones—not credentials or awards.</p><div className="profile-achievement-list">{achievementNames.length ? achievementNames.map((name, index) => <div className="profile-achievement" key={`${name}-${index}`}><span className="profile-achievement-mark"><Check size={15}/></span><span><strong>{name}</strong><small>Completed activity · recorded in your CareerTwin</small></span></div>) : <div className="profile-achievement"><span className="profile-achievement-mark muted"><Sparkles size={15}/></span><span><strong>Your next milestone starts with one action</strong><small>Completed activities will appear here as you build your evidence trail.</small></span></div>}<div className="profile-achievement-total"><span>{state.completed.length}</span><div><strong>Activities completed</strong><small>These milestones are derived from your saved activity history.</small></div></div></div></Card>
    </div>

    <div className="section-title"><div><h2>Portfolio projects</h2><p>{state.projects.length} documented piece{state.projects.length === 1 ? '' : 's'} of work in your Twin.</p></div></div>
    {state.projects.length ? <div className="proof-project-grid">{state.projects.map(project => <Card className="proof-project-card" key={project.id}><div className="proof-project-heading"><span className="proof-project-icon"><BriefcaseBusiness size={17}/></span><span><Pill tone="purple">{project.type || 'Project'}</Pill><h3>{project.name}</h3></span></div><p className="proof-project-description">{project.description}</p>{project.technologies.length > 0 && <div className="tag-list">{project.technologies.map(technology => <span className="tag" key={technology}>{technology}</span>)}</div>}<div className="tag-list proof-demonstrated-skills">{project.skills.map(skill => <span className="tag" key={skill}>{skill}</span>)}</div><div className="proof-project-foot"><span>{project.date || 'Date not set'}</span><ProjectLinks project={project}/></div></Card>)}</div> : <Card><p className="proof-empty-line">Your projects will appear here after you add them in My Proof.</p></Card>}

    {shareLink && <Card className="profile-share-result"><div><span className="profile-share-icon"><Share2 size={17}/></span><span><strong>{mode === 'demo' ? 'Static demo profile link' : 'Your public profile link'}</strong><small>{mode === 'demo' ? 'This always opens the fixed Ananya demo, not your private browser edits.' : 'Only the public profile snapshot is available at this link.'}</small></span></div><input readOnly value={shareLink} aria-label="Share link" onFocus={event => event.currentTarget.select()}/><button className="profile-copy-button" onClick={async () => { const copied = await copyText(shareLink); toast[copied ? 'success' : 'error'](copied ? 'Link copied' : 'Copy failed'); }}><Copy size={14}/> Copy link</button></Card>}

    <Modal open={consentOpen} onClose={() => setConsentOpen(false)} title="Share a public CareerTwin profile?" description="Review what will be visible before you create a share link.">
      <div className="profile-consent-box"><span className="profile-consent-icon"><LockKeyhole size={17}/></span><div><strong>Only these career details are included</strong><p>Your public name, target career, skill scores and levels, project portfolio, evidence labels, and achievement highlights. The link is viewable by anyone who has it.</p></div></div>
      <div className="profile-consent-private"><ShieldCheck size={15}/><span>Your college, degree, year, branch, learning preferences, location, internship preferences, account email, and other private details are not included.</span></div>
      <p className="proof-form-assist">Your saved private CareerTwin is used to create this snapshot. Subsequent edits are not silently published; create a new share link when you want to share an updated snapshot.</p>
      <div className="modal-actions"><Btn variant="secondary" onClick={() => setConsentOpen(false)}>Cancel</Btn><Btn disabled={shareBusy || share.isPending} onClick={confirmAccountShare}>{shareBusy ? 'Creating link…' : 'I consent — create link'}<Share2 size={15}/></Btn></div>
    </Modal>

    <Modal open={demoLinkOpen} onClose={() => setDemoLinkOpen(false)} title="Share the fixed demo profile" description="Demo links do not publish this browser's edited CareerTwin.">
      <div className="profile-consent-box"><span className="profile-consent-icon"><ShieldCheck size={17}/></span><div><strong>Static example only</strong><p>The link opens the pre-populated Ananya Ray demo profile. Any skills, projects, or profile edits made in this private demo workspace are not shared.</p></div></div>
      <div className="modal-actions"><Btn variant="secondary" onClick={() => setDemoLinkOpen(false)}>Cancel</Btn><Btn onClick={copyDemoLink}>Copy demo link <Copy size={14}/></Btn></div>
    </Modal>
  </div>;
}
