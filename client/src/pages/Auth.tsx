import { useEffect, useState, type FormEvent } from 'react';
import { useLocation } from 'wouter';
import { ArrowRight, Check, Eye, EyeOff, Loader2, LockKeyhole, ShieldCheck, Sparkles } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { useCareer } from '@/contexts/CareerContext';
import { Brand, Btn, Pill } from '@/components/career/UI';
import '@/auth.css';

export default function Auth() {
  const [, navigate] = useLocation();
  const { user, activateAccount, enterDemo } = useCareer();
  const utils = trpc.useUtils();
  const register = trpc.auth.register.useMutation();
  const login = trpc.auth.login.useMutation();
  const [kind, setKind] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const oldTitle = document.title;
    document.title = 'Sign in or create your account · CareerTwin';
    return () => { document.title = oldTitle; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError('');
    if (kind === 'register' && password.length < 10) {
      setError('Choose a password with at least 10 characters.');
      return;
    }
    setPending(true);
    try {
      const result = kind === 'register'
        ? await register.mutateAsync({ name: name.trim(), email: email.trim(), password })
        : await login.mutateAsync({ email: email.trim(), password });
      // Check the session, not just the login response: iframe cookie policies
      // can block a valid Set-Cookie even though registration succeeded.
      await utils.auth.me.invalidate();
      const sessionUser = await utils.auth.me.fetch(undefined, { staleTime: 0 });
      if (!sessionUser || sessionUser.id !== result.user.id) {
        throw new Error('Your browser blocked the sign-in cookie. Open the published CareerTwin website in its own tab and sign in again. If you just registered, your account was created.');
      }
      utils.auth.me.setData(undefined, sessionUser);
      utils.career.load.reset();
      setPassword('');
      activateAccount();
      navigate('/');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to connect. Please try again.');
    } finally {
      setPending(false);
    }
  }

  return <main className="account-page">
    <section className="account-story">
      <Brand />
      <div className="account-story-copy">
        <Pill>YOUR CAREER, EVOLVING</Pill>
        <h1>Your future deserves<br />more than a guess.</h1>
        <p>Build your skills. Try real career decisions. Turn what you learn into evidence—and a clearer next step.</p>
        <div className="account-path"><span>Discover</span><ArrowRight size={14}/><span>Build</span><ArrowRight size={14}/><span>Prove</span></div>
        <div className="account-promises">
          <div><ShieldCheck size={19}/><span><strong>Your own private workspace</strong><small>Progress belongs to your account, not the demo.</small></span></div>
          <div><Sparkles size={19}/><span><strong>AI advice with context</strong><small>Your goals, skills, and next practical action.</small></span></div>
          <div><Check size={19}/><span><strong>Start where you are</strong><small>No perfect profile or career certainty required.</small></span></div>
        </div>
      </div>
      <small className="account-story-footnote">Not predicting your future. Helping you build it.</small>
    </section>
    <section className="account-form-side" aria-label="CareerTwin account">
      <div className="account-form-card">
        <span className="account-lock"><LockKeyhole size={23}/></span>
        <div className="account-heading"><span className="eyebrow">YOUR PERSONAL CAREERTWIN</span><h2>{kind === 'register' ? 'A new chapter starts here.' : 'Welcome back.'}</h2><p>{kind === 'register' ? 'Create your account, then build a Twin that starts with you.' : 'Sign in to your saved skills, projects, and career progress.'}</p></div>
        {user ? <div className="account-existing"><p>You’re signed in as <strong>{user.email || user.name}</strong>.</p><Btn onClick={() => { activateAccount(); navigate('/'); }}>Open my workspace <ArrowRight size={16}/></Btn></div> : <>
          <div className="account-tabs" role="group" aria-label="Account action">
            <button type="button" disabled={pending} aria-pressed={kind === 'login'} onClick={() => { setKind('login'); setError(''); }}>Sign in</button>
            <button type="button" disabled={pending} aria-pressed={kind === 'register'} onClick={() => { setKind('register'); setError(''); }}>Create account</button>
          </div>
          <form onSubmit={submit} className="account-form">
            {kind === 'register' && <label htmlFor="account-name">Your name<input id="account-name" name="name" autoComplete="name" required maxLength={120} value={name} onChange={e => setName(e.target.value)} disabled={pending} placeholder="How should we call you?"/></label>}
            <label htmlFor="account-email">Email address<input id="account-email" name="email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} disabled={pending} placeholder="you@example.com"/></label>
            <label htmlFor="account-password">Password<div className="account-password"><input id="account-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete={kind === 'register' ? 'new-password' : 'current-password'} required minLength={kind === 'register' ? 10 : 1} maxLength={128} value={password} onChange={e => setPassword(e.target.value)} disabled={pending} aria-describedby={kind === 'register' ? 'password-help' : undefined} placeholder={kind === 'register' ? 'At least 10 characters' : 'Your password'}/><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></label>
            {kind === 'register' && <small id="password-help" className="account-password-help">Use a long, unique password. Your password is never stored as plain text.</small>}
            {error && <p className="account-error" role="alert">{error}</p>}
            <Btn type="submit" disabled={pending} className="account-submit">{pending ? <><Loader2 size={17} className="animate-spin"/>Connecting securely…</> : <>{kind === 'register' ? 'Create my account' : 'Sign in'}<ArrowRight size={17}/></>}</Btn>
          </form>
        </>}
        <p className="account-security"><LockKeyhole size={12}/>Secure session · Your workspace stays private</p>
        <div className="account-demo"><span>Want to explore first?</span><button type="button" disabled={pending} onClick={() => { enterDemo(); navigate('/'); }}>Try the separate demo <ArrowRight size={13}/></button><small>No account needed. Demo progress is saved only on this device.</small></div>
        <p className="account-guidance">Career indicators and AI advice are estimates—not employment guarantees.</p>
      </div>
    </section>
  </main>;
}
