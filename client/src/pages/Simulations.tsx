import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { FlaskConical, ArrowRight, ArrowUpRight, Clock3, Check, Lightbulb, Target, RefreshCw, ShieldCheck, Sparkles, ChevronRight, Zap, LoaderCircle, AlertCircle } from 'lucide-react';
import { useCareer } from '@/contexts/CareerContext';
import { trpc } from '@/lib/trpc';
import { applyActivity, calculateReadiness, getDNA, getReadinessBreakdown, simulationStages } from '@shared/careerEngine';
import { getDecisionFallback } from '@shared/simulationLearning';
import type { Activity, CareerState, DecisionAnalysis, ImpactSkill } from '@shared/careerTypes';
import { Btn, Card, DNAChart, PageHeading, Pill } from '@/components/career/UI';

type AnalysisResult = { analysis: DecisionAnalysis; source: 'ai' | 'fallback'; retryable: boolean };
type TwinChange = { before: CareerState; previous: number; current: number; previousExact: number; currentExact: number; key: number };
const impactIndicators: Record<ImpactSkill, string> = { Analytical: 'Analytical Thinking', Technical: 'Technical Skills', 'Problem Solving': 'Problem Solving', Communication: 'Communication', 'Career Knowledge': 'Career Knowledge' };
const signed = (value: number) => `${value > 0 ? '+' : ''}${value}`;
const fallback = (stage: number, choice: number): AnalysisResult => ({ analysis: getDecisionFallback(stage, choice), source: 'fallback', retryable: true });

export default function Simulations() {
  const { state, ready, activity, mode } = useCareer();
  const [, navigate] = useLocation();
  const mutation = trpc.career.simulationAnalysis.useMutation();
  const [started, setStarted] = useState(() => new URLSearchParams(window.location.search).get('start') === '1');
  const [stage, setStage] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [change, setChange] = useState<TwinChange | null>(null);
  const token = useRef(0);
  const liveState = useRef(state);
  liveState.current = state;
  const analysisRef = useRef<HTMLDivElement>(null);
  const current = simulationStages[stage];
  const complete = state.simulationResults.length >= 3;

  useEffect(() => () => { token.current += 1; }, []);
  const selectStage = (index: number) => {
    token.current += 1;
    const saved = liveState.current.simulationResults.find(item => item.stage === index);
    setStage(index); setChoice(saved?.choice ?? null); setPending(false); setError(''); setChange(null);
    setResult(saved?.analysis ? { analysis: saved.analysis, source: saved.analysisSource ?? 'fallback', retryable: saved.analysisSource !== 'ai' } : null);
    document.querySelector('main.content')?.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const reviewAnalysis = () => {
    analysisRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    analysisRef.current?.focus({ preventScroll: true });
  };
  const analyze = async (selected: number) => {
    if (pending) return;
    const request = ++token.current;
    const selectedStage = stage;
    setChoice(selected); setPending(true); setError(''); setResult(null); setChange(null);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timedFallback = new Promise<AnalysisResult>(resolve => { timer = setTimeout(() => resolve(fallback(selectedStage, selected)), 23_000); });
    try {
      let response: AnalysisResult;
      try { response = await Promise.race([mutation.mutateAsync({ stage: selectedStage, choice: selected, demo: mode === 'demo' }), timedFallback]); }
      catch { response = fallback(selectedStage, selected); if (token.current === request) setError('The AI service could not be reached. Your choice is safe; retry when you are ready.'); }
      if (token.current !== request) return;
      const value: Activity = {
        id: `simulation-stage-${selectedStage}`, kind: 'simulation', stage: selectedStage, choice: selected,
        title: `AI/ML simulation: ${simulationStages[selectedStage].title}`,
        skills: ['Analytical Thinking', 'Problem Solving', 'Machine Learning'],
        quality: response.analysis.verdict === 'strong' ? 92 : response.analysis.verdict === 'mixed' ? 65 : 40,
        analysis: response.analysis, analysisSource: response.source, impacts: response.analysis.skill_impacts,
      };
      const before = liveState.current;
      const after = applyActivity(before, value);
      setChange({ before, previous: calculateReadiness(before), current: calculateReadiness(after), previousExact: getReadinessBreakdown(before).total, currentExact: getReadinessBreakdown(after).total, key: request });
      activity(value); setResult(response);
    } finally {
      if (timer) clearTimeout(timer);
      if (token.current === request) setPending(false);
    }
  };
  const dna = getDNA(state);
  const previousDNA = change ? getDNA(change.before) : null;

  return <>
    <PageHeading eyebrow="EXPERIENCE" title="Don't just imagine the work. Try it." subtitle="Real scenarios. Thoughtful decisions. Discover what a career actually feels like." action={<Pill><FlaskConical size={13}/>CAREER LAB</Pill>}/>
    {!started ? <>
      <Card className="simulation-hero"><div><Pill>FEATURED SIMULATION</Pill><h2>A day as an<br/><span>AI/ML Engineer.</span></h2><p>You’ve joined the data team at a growing subscription company. Your first challenge? Understand why customers leave—and help the team act before they do.</p><div className="sim-tags"><span><Clock3 size={15}/>8 minutes</span><span><FlaskConical size={15}/>3 realistic stages</span><span><Zap size={15}/>+20 XP per stage</span></div><Btn onClick={() => { setStarted(true); selectStage(0); }}>{complete ? 'Revisit your decisions' : 'Enter the simulation'}<ArrowRight size={17}/></Btn></div><div className="simulation-art"><div className="sim-art-orbit"/><FlaskConical size={88} strokeWidth={1}/><span>10,000 customers.<br/>One important question.</span></div></Card>
      <div className="section-title"><h2>More paths to experience</h2><Pill tone="gray">DISCOVER FIRST</Pill></div><div className="section-grid">{['Software Engineer', 'Data Scientist', 'Product Manager'].map(name => <Card key={name}><Pill tone="gray">NEXT IN THE CAREER LAB</Pill><h2 style={{ margin: '18px 0 10px' }}>{name}</h2><p>Explore the responsibilities and the skills behind the role while we build its interactive simulation.</p><Btn variant="ghost" onClick={() => navigate('/explore')} style={{ marginTop: 18 }}>Explore this career <ArrowUpRight size={15}/></Btn></Card>)}</div>
    </> : <>
      <div className="sim-topline"><button className="text-action" onClick={() => { token.current += 1; setPending(false); setStarted(false); }}>← All simulations</button><span><Pill>AI/ML ENGINEER</Pill><span>Customer churn challenge</span></span><Pill tone="green">{state.simulationResults.length}/3 stages completed</Pill></div>
      <div className="simulation-workspace">
        <Card className="simulation-stage">
          <div className="stage-tabs">{simulationStages.map((item, index) => <button key={item.title} disabled={pending || (index > 0 && !state.simulationResults.some(saved => saved.stage === index - 1))} className={stage === index ? 'active' : ''} onClick={() => selectStage(index)}><span>{state.simulationResults.some(saved => saved.stage === index) ? <Check size={13}/> : index + 1}</span><strong>{item.title}</strong>{index < 2 && <ChevronRight size={15}/>}</button>)}</div>
          <div className="scenario-block"><Pill>STAGE {stage + 1} · REAL-WORLD SCENARIO</Pill><h2>{current.title}</h2><p>{current.scenario}</p></div>
          <h3 className="decision-question">{current.question}</h3>
          <div className="decision-options">{current.options.map((option, index) => <button key={option} disabled={pending} aria-pressed={choice === index} className={choice === index ? 'selected' : ''} onClick={() => { void analyze(index); }}><span>{String.fromCharCode(65 + index)}</span><div className="option-copy">{option}</div>{choice === index && <Check size={17} className="option-check"/>}</button>)}</div>
          <div className="decision-footer"><span><ShieldCheck size={14}/>Choose an option to get AI feedback. Revisions replace your prior decision.</span><Btn disabled={choice === null} onClick={reviewAnalysis}>{pending ? <><LoaderCircle size={16} className="mission-spinner"/>Analyzing…</> : <>Continue to analysis <ArrowRight size={16}/></>}</Btn></div>
        </Card>
        <div ref={analysisRef} tabIndex={-1} className="analysis-focus">
          <Card className="analysis-panel live-analysis">
            <div className="analysis-icon"><Sparkles size={23}/></div><h2>Decision Analysis</h2><p>Understand your choice, the professional next step, and its effect on your Twin.</p>
            {pending ? <div className="analysis-empty analysis-loading" role="status" aria-live="polite"><LoaderCircle size={32} className="mission-spinner"/><h3>Thinking through your decision…</h3><p>Checking trade-offs and affected skills.<br/>A slow response will show a safe fallback, not a blank screen.</p></div> : result ? <div className="analysis-content" aria-live="polite">
              <Pill tone={result.analysis.verdict === 'strong' ? 'green' : 'amber'}>{result.analysis.verdict === 'strong' ? 'STRONG DECISION' : result.analysis.verdict === 'mixed' ? 'SENSIBLE, WITH TRADE-OFFS' : 'A LEARNING OPPORTUNITY'}</Pill>
              <div className="analysis-source"><Sparkles size={12}/>{result.source === 'ai' ? 'AI-generated feedback for this choice' : mode === 'demo' ? 'Choice-specific demo guidance · not live AI' : 'Choice-specific fallback · live AI could not complete'}</div>
              {result.retryable && <div className="analysis-retry"><p><AlertCircle size={14}/>{error || 'The AI response was slow or unusable. These authored notes keep the demo moving.'}</p><Btn variant="secondary" onClick={() => { if (choice !== null) void analyze(choice); }}><RefreshCw size={14}/>Retry AI analysis</Btn></div>}
              <div className="analysis-section"><span><Check size={15}/>Why this choice matters</span><p>{result.analysis.explanation}</p></div>
              <div className="analysis-section"><span><Lightbulb size={15}/>What a real professional would do</span><p>{result.analysis.better_approach}</p></div>
              <div className="decision-impacts"><span>THIS DECISION’S ESTIMATED IMPACTS</span><div>{Object.entries(result.analysis.skill_impacts).filter(([, amount]) => amount !== 0).map(([skill, amount]) => <Pill key={skill} tone={amount > 0 ? 'green' : 'amber'}>{skill} {signed(amount)}</Pill>)}</div><p>These impacts replace this stage’s previous impacts; they do not stack on retry.</p></div>
              <div key={change?.key ?? 'saved'} className={`twin-update ${change ? 'twin-change-animate' : ''}`}>
                <span><Sparkles size={15}/>{change ? 'YOUR CAREERTWIN UPDATED' : 'YOUR CURRENT CAREERTWIN'}</span>
                <strong>{change ? <>{change.previous}% <ArrowRight size={18}/> {change.current}%</> : <>{ready}%</>}</strong>
                <p>Career Readiness{change ? ` · ${signed(change.current - change.previous)} points` : ' · saved decision applied'}</p>
                {change && <p>Weighted score: {change.previousExact.toFixed(2)} → {change.currentExact.toFixed(2)} · rounded above</p>}
                <div className="dna-changes">{(Object.keys(impactIndicators) as ImpactSkill[]).map(skill => {
                  const indicator = impactIndicators[skill];
                  const after = dna.find(item => item.name === indicator)?.score ?? 0;
                  const before = previousDNA?.find(item => item.name === indicator)?.score;
                  return <div key={skill}><span>{skill}</span><strong>{before !== undefined ? `${before} → ${after}` : after}<small>{before !== undefined ? signed(after - before) : ''}</small></strong></div>;
                })}</div>
              </div>
              <div className="analysis-dna"><DNAChart state={state} before={change?.before} full/><p>{change ? 'Dashed: before · Purple: after' : 'Your current Career DNA'} · fixed 0–100 scale</p></div>
              <p className="analysis-honesty">AI feedback is an estimated practice signal, not a validated ability test. +20 XP is counted once per stage; changing choices replaces the saved analysis and impacts.</p>
              {stage < 2 ? <Btn onClick={() => selectStage(stage + 1)}>Next stage <ArrowRight size={15}/></Btn> : <Btn onClick={() => navigate('/roadmap')}>Continue to My Roadmap <ArrowRight size={15}/></Btn>}
            </div> : <div className="analysis-empty"><Target size={36}/><p>Make a decision to reveal your analysis.<br/>There’s something to learn from every choice.</p></div>}
          </Card>
        </div>
      </div>
      {complete && <Card className="career-fit"><div><Pill tone="green">CAREER FIT INSIGHT</Pill><h2>Evidence, not a verdict.</h2><p>You explored all three stages. Your decision feedback highlights practical strengths and trade-offs; mathematics and ML fundamentals are still useful next steps. Continue to your roadmap to turn this practice into project evidence.</p><Btn variant="ghost" onClick={() => navigate('/roadmap')}>Open My Roadmap <ArrowRight size={15}/></Btn></div><div><span>Decision practice <Pill tone="green">3 stages</Pill></span><span>Technical reasoning <Pill>Keep building</Pill></span><span>Mathematics <Pill tone="amber">Build next</Pill></span></div></Card>}
    </>}
  </>;
}
