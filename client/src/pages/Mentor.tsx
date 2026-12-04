import { useEffect, useRef, useState } from 'react';
import { Sparkles, Send, ArrowUpRight, Loader2, ShieldCheck, Target, Code2, RefreshCw, Info, LogIn } from 'lucide-react';
import { Streamdown } from 'streamdown';
import { useCareer } from '@/contexts/CareerContext';
import { trpc } from '@/lib/trpc';
import { getGaps, mentorFallback } from '@shared/careerEngine';
import { Card, PageHeading, Pill, Btn } from '@/components/career/UI';

interface Message {
  role: 'user' | 'assistant';
  text: string;
  source?: 'ai' | 'fallback';
  cached?: boolean;
}
export default function Mentor() {
  const { state, ready, mode, user, login } = useCareer();
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [retryQuestion, setRetryQuestion] = useState('');
  const mutation = trpc.career.mentor.useMutation();
  const bottom = useRef<HTMLDivElement>(null);
  const inFlight = useRef(false);
  const gaps = getGaps(state);
  const prompts = ['What should I learn next?', 'Why is my readiness score low?', 'How can I improve my ML score?', 'Which project should I build?', 'What career am I currently closest to?'];
  const accountKey = `${mode}:${user?.id || 'demo'}`;
  const currentAccount = useRef(accountKey);
  currentAccount.current = accountKey;

  useEffect(() => {
    setMessages([]); setQuestion(''); setError(''); setRetryQuestion('');
  }, [accountKey]);
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, pending]);

  async function ask(raw: string, retry = false) {
    const text = raw.trim().slice(0, 1_000);
    if (!text || inFlight.current) return;
    inFlight.current = true;
    const requestAccount = accountKey;
    const prior = retry ? messages.slice(0, -2) : messages;
    const history = prior.slice(-6).map(message => ({ role: message.role, text: message.text.slice(0, 1_200) }));
    setQuestion(''); setError(''); setRetryQuestion('');
    setMessages([...prior, { role: 'user', text }]);
    setPending(true);
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = await Promise.race([
        mutation.mutateAsync({ state, question: text, history, demo: mode === 'demo' }),
        new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Mentor response timed out')), 24_000); }),
      ]);
      if (currentAccount.current !== requestAccount) return;
      setMessages(previous => [...previous, { role: 'assistant', text: result.text, source: result.source, cached: result.cached }]);
      if (result.source === 'fallback' && mode === 'account') {
        setError('Live AI could not complete this request. Context-based guidance is shown; you can retry.');
        setRetryQuestion(text);
      }
    } catch (failure) {
      if (currentAccount.current !== requestAccount) return;
      setMessages(previous => [...previous, { role: 'assistant', text: mentorFallback(state, text), source: 'fallback' }]);
      const detail = failure instanceof Error ? failure.message : 'Unable to connect.';
      setError(`${detail} Context-based guidance is shown instead; your conversation is preserved.`);
      setRetryQuestion(text);
    } finally {
      if (timer) clearTimeout(timer);
      inFlight.current = false;
      setPending(false);
    }
  }

  return <>
    <PageHeading eyebrow="YOUR AI CAREER MENTOR" title="Advice that starts with your evidence." subtitle="A thinking partner for your next step—not a chatbot that guesses your future." action={<Pill tone={mode === 'account' ? 'green' : 'gray'}><Sparkles size={13}/>{mode === 'account' ? 'ACCOUNT AI · CONTEXT AWARE' : 'DEMO · CONTEXT GUIDANCE'}</Pill>}/>
    {mode === 'demo' && <div className="demo-banner"><span><Info size={15}/><strong>Demo guidance is not a live AI response.</strong><span> Sign in for personalized AI conversations.</span></span><div><button onClick={login}><LogIn size={14}/>Sign in for live AI</button></div></div>}
    <div className="mentor-layout">
      <Card className="mentor-conversation">
        <div className="mentor-chat-head"><div className="mentor-orb"><Sparkles size={21}/></div><div><strong>Your CareerTwin Mentor</strong><span><span className="live-dot"/>{mode === 'account' ? 'Uses your learning evidence and recent conversation' : 'Sample context · no paid AI requests'}</span></div><button aria-label="Clear conversation" disabled={pending} onClick={() => { setMessages([]); setError(''); setRetryQuestion(''); }}><RefreshCw size={16}/></button></div>
        <div className="chat-messages" aria-live="polite" aria-busy={pending}>
          {messages.length === 0 ? <div className="mentor-welcome"><Sparkles size={32}/><h2>Let's make your next step clearer.</h2><p>Hi {state.profile.name.split(' ')[0] || 'there'}. Your {state.profile.target || 'career'} readiness indicator is {ready}%. You have {state.projects.length} projects to build on. Your next priority is {gaps[0]?.name || 'keeping your evidence fresh'}. What would you like to work through?</p><div className="mentor-prompts">{prompts.map(prompt => <button key={prompt} disabled={pending} onClick={() => void ask(prompt)}>{prompt}<ArrowUpRight size={14}/></button>)}</div></div> : messages.map((message, index) => <div key={index} className={`chat-message ${message.role}`}><span className="chat-avatar">{message.role === 'assistant' ? <Sparkles size={16}/> : state.profile.name[0] || 'Y'}</span><div>{message.role === 'assistant' ? <Streamdown>{message.text}</Streamdown> : <p>{message.text}</p>}{message.source && <small>{message.source === 'ai' ? `${message.cached ? 'Previously generated AI guidance' : 'AI-generated guidance'} · learning context + recent conversation` : 'Context-based guidance · not a live AI response'}</small>}</div></div>)}
          {pending && <div className="mentor-thinking"><Loader2 size={15} className="animate-spin"/>Reading your evidence and thinking through your next step…</div>}
          <div ref={bottom}/>
        </div>
        {error && <div className="mentor-error" role="status"><Info size={13}/><span>{error}</span>{retryQuestion && <Btn variant="ghost" disabled={pending} onClick={() => void ask(retryQuestion, true)}>Retry <RefreshCw size={12}/></Btn>}</div>}
        <form className="mentor-input" onSubmit={event => { event.preventDefault(); void ask(question); }}><input value={question} maxLength={1_000} onChange={event => setQuestion(event.target.value)} disabled={pending} placeholder="Ask about your next skill, project, or career decision…" aria-label="Ask your career mentor"/><button type="submit" disabled={pending || !question.trim()} aria-label="Send question"><Send size={18}/></button></form>
        <p className="chat-footnote">AI guidance can be wrong. It doesn't guarantee career fit or employment. Your password and API credentials stay out of AI requests. Recent conversation is kept in this page, not a public profile.</p>
      </Card>
      <aside className="mentor-context"><Card><Pill>WHAT YOUR MENTOR KNOWS</Pill><h2>Your starting point.</h2><div className="mentor-context-item"><Target size={18}/><span>Target career<strong>{state.profile.target || 'Exploring'}</strong></span></div><div className="mentor-context-item"><ShieldCheck size={18}/><span>Readiness indicator<strong>{ready}% · {state.evidence.length} evidence items</strong></span></div><div className="mentor-context-item"><Code2 size={18}/><span>Your foundation<strong>{state.skills.filter(skill => skill.score >= 65).slice(0, 3).map(skill => skill.name).join(', ') || 'Start with your first skill'}</strong></span></div><div className="mentor-context-item"><Sparkles size={18}/><span>Daily learning budget<strong>{state.profile.dailyHours} hour{state.profile.dailyHours === 1 ? '' : 's'} · {state.profile.learningStyle || 'Your preferred style'}</strong></span></div><div className="mentor-next-priority"><small>NEXT PRIORITY</small><h3>{gaps[0]?.name || 'More project evidence'}</h3><p>{gaps[0]?.reason || 'Keep demonstrating what you can do.'}</p></div></Card><Card className="mentor-boundary"><Info size={19}/><h3>Your agency comes first.</h3><p>We use evidence to suggest a next step. We don't decide who you are, what you must become, or whether you'll get a job.</p></Card></aside>
    </div>
  </>;
}
