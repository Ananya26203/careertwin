import { useState } from 'react';
import { useLocation } from 'wouter';
import {
  ArrowRight, ArrowUpRight, Flame, Sparkles, Target, Dna, Zap, FlaskConical, Clock3,
  ChevronRight, ShieldCheck, BriefcaseBusiness, Check, BarChart3, TriangleAlert,
  GraduationCap, Info, Code2, Trophy,
} from 'lucide-react';
import { useCareer } from '@/contexts/CareerContext';
import { getGaps, getLevel, getReadinessBreakdown, opportunities, matchOpportunity } from '@shared/careerEngine';
import { Btn, Card, CardHead, DNAChart, Modal, Pill, Progress, ReadinessRing } from '@/components/career/UI';
import MissionDialog from '@/components/career/MissionDialog';

export default function Dashboard() {
  const [, navigate] = useLocation();
  const { state, ready, mode, activity, enterDemo, login } = useCareer();
  const [banner, setBanner] = useState(() => !sessionStorage.getItem('careertwin-demo-entered'));
  const [mission, setMission] = useState(false);
  const [revival, setRevival] = useState(false);
  const [answer, setAnswer] = useState(-1);
  const [scoreInfo, setScoreInfo] = useState(false);
  const level = getLevel(state.xp);
  const gaps = getGaps(state).slice(0, 3);
  const readinessBreakdown = getReadinessBreakdown(state);
  const missionId = `mission-${new Date().toISOString().slice(0, 10)}`;
  const missionDone = state.completed.includes(missionId);
  const lastChange = state.history.at(-1);
  const change = lastChange ? ready - lastChange.previous : 0;
  const python = state.skills.find(skill => skill.name === 'Python');
  const stale = python && Date.now() - new Date(python.lastPracticed).getTime() > 30 * 86400000;

  return <>
    {mode === 'demo' && banner && <div className="demo-banner">
      <span><Sparkles size={15}/><strong>You’re exploring a sample Twin.</strong><span> Create an account for your own saved progress and live AI.</span></span>
      <div><button onClick={() => { enterDemo(); setBanner(false); sessionStorage.setItem('careertwin-demo-entered', 'true'); }}>Keep exploring <ArrowRight size={14}/></button><button className="banner-account" onClick={login}>Create my account <ArrowRight size={14}/></button></div>
    </div>}

    <div className="dashboard-greeting">
      <div>
        <div className="eyebrow"><span className="live-dot"/> YOUR CAREER OPERATING SYSTEM</div>
        <h1>Hey {state.profile.name.split(' ')[0]}{mode === 'demo' && <span className="demo-profile-tag">DEMO PROFILE</span>}, <span>your future is taking shape.</span></h1>
        <p>Every skill you build. Every decision you make. A stronger CareerTwin.</p>
        <div className="greeting-actions">
          <Btn className="greeting-start" onClick={() => navigate('/simulations?start=1')}>Start here <ArrowRight size={16}/></Btn>
        </div>
      </div>
      <div className="streak-badge"><span><Flame size={18}/>{state.streak}-day streak</span><small>Keep the momentum going</small></div>
    </div>

    <div className="journey-strip">{['Discover', 'Experience', 'Build', 'Prove', 'Match', 'Adapt'].map((step, i) => <button key={step} onClick={() => navigate(['/explore', '/simulations', '/roadmap', '/proof', '/opportunities', '/what-if'][i])} className={i === 2 ? 'current' : ''}><span>{(i === 0 && state.onboardingComplete) || (i === 1 && state.simulationResults.length > 0) ? <Check size={11}/> : `0${i + 1}`}</span>{step}{i < 5 && <ChevronRight size={12}/>}</button>)}<span className="journey-note">A journey, not a verdict.</span></div>

    <div className="dashboard-top-grid">
      <Card className="readiness-card">
        <CardHead icon={<Target size={17}/>} title="Career Readiness" action="How it works" onAction={() => setScoreInfo(true)}/>
        <div className="readiness-body">
          <ReadinessRing value={ready}/>
          <div className="readiness-copy">
            <Pill>YOUR TARGET CAREER</Pill><h2>{state.profile.target}</h2>
            <span className={`score-change ${change < 0 ? 'negative' : ''}`}><ArrowUpRight size={15}/>{change >= 0 ? '+' : ''}{change}% <span>{lastChange ? 'from your last update' : 'initial estimate'}</span></span>
            <p>{lastChange ? lastChange.reason : 'Your starting estimate. Build activity evidence to track real progress.'}</p>
          </div>
        </div>
        <div className="readiness-bottom"><span><span className="live-dot"/>Based on your skills & real evidence</span><button onClick={() => navigate('/my-profile')}>View your Twin <ArrowRight size={15}/></button></div>
      </Card>
      <Card className="dna-card"><CardHead icon={<Dna size={17}/>} title="Your Career DNA" action="Explore" onAction={() => navigate('/skills')}/><DNAChart state={state}/><p className="chart-footnote"><i/>Your estimated readiness indicators</p></Card>
      <Card className="mission-card">
        <CardHead icon={<Zap size={17}/>} title="Today's Mission"/><Pill tone="green">{missionDone ? 'MISSION COMPLETE' : 'SMALL STEP. REAL PROGRESS.'}</Pill>
        <div className="mission-code"><Code2 size={24}/></div><h2>{missionDone ? 'One step closer to your future.' : 'Turn data into a story.'}</h2>
        <p>Analyze a CSV dataset using Python. Find 3 insights hiding in the numbers.</p>
        <div className="mission-meta"><span><Clock3 size={14}/>30 min</span><span className="xp-inline"><Zap size={13}/>+10 XP</span></div>
        <Btn onClick={() => setMission(true)} variant={missionDone ? 'secondary' : 'primary'}>{missionDone ? 'View mission' : 'Start mission'}<ArrowRight size={16}/></Btn>
      </Card>
    </div>

    <div className="dashboard-mid-grid">
      <Card className="next-moves">
        <CardHead icon={<Target size={17}/>} title="Your next best moves" action="Skill Gap Radar" onAction={() => navigate('/skills')}/>
        <p className="card-subtitle">You don't need 20 courses. Just the next few right skills.</p>
        <div className="gap-list">{gaps.map((gap, i) => <button key={gap.name} onClick={() => navigate('/skills')}><span className={`priority-number priority-${i}`}>0{i + 1}</span><span><strong>{gap.name}</strong><small>{gap.reason}</small></span><Pill tone={i === 0 ? 'amber' : 'gray'}>{i === 0 ? 'High impact' : i === 1 ? 'Core skill' : 'Hands-on'}</Pill><ChevronRight size={15}/></button>)}</div>
      </Card>
      <Card className="simulation-promo">
        <div className="promo-decoration"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="orbit orbit-three"/><span><FlaskConical size={30}/></span></div>
        <Pill>EXPERIENCE, DON'T JUST EXPLORE</Pill><h2>A day in the life.<br/>Before it's your life.</h2>
        <p>Step into an AI/ML Engineer's shoes.<br/>Real scenarios. Your decisions. New insights.</p>
        <div className="promo-bottom"><Btn variant="secondary" onClick={() => navigate('/simulations')}>Start simulation <ArrowUpRight size={15}/></Btn><span><Clock3 size={13}/>8 min · 3 stages</span></div>
      </Card>
      <Card className="projection-promo">
        <Pill>WHAT IF?</Pill>
        <div className="mini-chart"><svg viewBox="0 0 245 80" preserveAspectRatio="none"><defs><linearGradient id="mini-fill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#a48ae8" stopOpacity=".25"/><stop offset="1" stopColor="#a48ae8" stopOpacity="0"/></linearGradient></defs><path d="M0 72 Q35 70 55 56 T110 45 T170 24 T245 6 L245 80 L0 80Z" fill="url(#mini-fill)"/><path d="M0 72 Q35 70 55 56 T110 45 T170 24 T245 6" stroke="#ad96ee" strokeWidth="2.5" fill="none" strokeDasharray="5 4"/><path d="M0 72 Q40 70 80 68 T160 65 T245 62" stroke="#555061" strokeWidth="2" fill="none"/></svg><span className="mini-projection">Your potential <ArrowUpRight size={12}/></span></div>
        <h2>Your future isn't fixed.</h2><p>What could 2 hours a day change?<br/>Let's simulate your next chapter.</p><button className="text-action" onClick={() => navigate('/what-if')}>Explore your possibilities <ArrowRight size={15}/></button>
      </Card>
    </div>

    <div className="dashboard-bottom-grid">
      <Card className="quest-card">
        <CardHead icon={<Trophy size={17}/>} title="Your Career Quest" action="Roadmap" onAction={() => navigate('/roadmap')}/>
        <div className="quest-level"><span className="level-emblem"><GraduationCap size={25}/></span><span><small>LEVEL {level.level}</small><h3>{level.name}</h3></span><Pill tone="purple"><Zap size={12}/>{state.xp} XP</Pill></div>
        <div className="xp-label"><span>Progress to the next level</span><strong>{state.xp} / {level.next} XP</strong></div><Progress value={level.progress}/><p className="quest-note">Every piece of evidence moves you forward.</p>
        {stale ? <div className="maintenance"><TriangleAlert size={17}/><span><strong>A little Python refresh?</strong><small>No practice logged in the last 30 days.</small></span><button onClick={() => setRevival(true)}>Revive <ArrowUpRight size={13}/></button></div> : <div className="maintenance fresh"><Check size={17}/><span><strong>{python ? 'Your Python practice is up to date.' : 'Build your first practice record.'}</strong><small>Keep building a little every day.</small></span></div>}
      </Card>
      <Card className="recent-evidence">
        <CardHead icon={<ShieldCheck size={17}/>} title="Recent evidence" action="My Proof" onAction={() => navigate('/proof')}/>
        {state.evidence.slice(-3).reverse().map((evidence, i) => <button className="evidence-preview" key={evidence.id} onClick={() => navigate('/proof')}><span className={`evidence-icon e${i}`}>{i === 0 ? <Code2 size={17}/> : i === 1 ? <FlaskConical size={17}/> : <BarChart3 size={17}/>}</span><span><strong>{evidence.title}</strong><small>{evidence.status} · {evidence.skills.slice(0, 2).join(', ')}</small></span><Check size={15}/></button>)}
        <span className="evidence-footer"><ShieldCheck size={12}/>Real work. Honest evidence. Yours to share.</span>
      </Card>
      <Card className="opportunities-preview">
        <CardHead icon={<BriefcaseBusiness size={17}/>} title="A step closer to opportunity" action="View all" onAction={() => navigate('/opportunities')}/>
        {opportunities.slice(0, 2).map(opportunity => { const match = matchOpportunity(state, opportunity); return <button className="opportunity-preview" key={opportunity.id} onClick={() => navigate('/opportunities')}><span className={`company-mark ${opportunity.id}`}>{opportunity.company.slice(0, 1)}</span><span><strong>{opportunity.title}</strong><small>{opportunity.company} · {opportunity.location}</small></span><span className="match-number">{match.score}%<small>match</small></span></button>; })}
        <span className="evidence-footer"><Info size={12}/>Demo opportunities · matched to your evidence</span>
      </Card>
    </div>

    <div className="mentor-strip"><div className="mentor-orb"><Sparkles size={20}/></div><div><strong>A mentor that knows your journey.</strong><span>Not generic advice. Your skills, your evidence, your next step.</span></div><button onClick={() => navigate('/mentor')}>Ask your AI mentor <ArrowUpRight size={15}/></button></div>

    <MissionDialog open={mission} onClose={() => setMission(false)}/>
    <Modal open={revival} onClose={() => setRevival(false)} title="10-minute Python revival" description="Skill Maintenance Alert · Practice keeps your evidence fresh.">
      <p>Which expression returns only even numbers from <code>nums = [1, 2, 3, 4]</code>?</p>
      <div className="decision-options">{['[n for n in nums if n % 2 == 0]', '[n for n in nums if n / 2 == 0]', 'nums.sort()', '[n * 2 for n in nums]'].map((option, i) => <button key={option} className={answer === i ? 'selected' : ''} onClick={() => setAnswer(i)}><span>{String.fromCharCode(65 + i)}</span><code>{option}</code></button>)}</div>
      {answer > 0 && <p className="inline-error">Try again: the modulo operator checks whether the remainder is zero.</p>}
      <Btn disabled={answer !== 0} onClick={() => { activity({ id: `revival-python-${new Date().toISOString().slice(0, 10)}`, kind: 'revival', title: 'Python revival challenge', skills: ['Python', 'Problem Solving'] }); setRevival(false); }}>Complete challenge <Check size={16}/></Btn>
    </Modal>
    <Modal open={scoreInfo} onClose={() => setScoreInfo(false)} title="Your score, explained" description="CareerTwin estimated readiness indicators — not scientifically validated and not a probability of getting a job.">
      <div className="score-breakdown">{readinessBreakdown.groups.map(group => <div key={group.label}><span>{group.label}<small>{group.weight}% weight · {group.value.toFixed(1)}% factor</small><small className="score-group-details">{group.details}</small></span><Progress value={group.value}/><strong>{group.contribution.toFixed(2)}%</strong></div>)}</div>
      <p className="disclaimer">Weighted contribution, rounded to the displayed score: {readinessBreakdown.score}%. Activities and evidence change these estimates; manual skill claims remain self-reported.</p>
    </Modal>
  </>;
}
