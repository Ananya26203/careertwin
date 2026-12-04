import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { LayoutDashboard, Compass, FlaskConical, ScanLine, Route, GitBranch, ShieldCheck, BriefcaseBusiness, Sparkles, Search, Bell, ChevronDown, ChevronRight, Menu, LifeBuoy, X, ArrowUpRight, LogOut, RotateCcw, Check, ExternalLink } from 'lucide-react';
import { useCareer } from '@/contexts/CareerContext';
import { getLevel, rescuePlan } from '@shared/careerEngine';
import { Brand, Btn, Modal, Pill, Progress } from './UI';
import '@/hackathon.css';
const nav = [
  { path: '/', name: 'Overview', icon: LayoutDashboard, group: 'YOUR WORKSPACE' },
  { path: '/explore', name: 'Explore careers', icon: Compass },
  { path: '/simulations', name: 'Simulations', icon: FlaskConical, badge: 'NEW' },
  { path: '/skills', name: 'Skill Gap Radar', icon: ScanLine },
  { path: '/roadmap', name: 'My Roadmap', icon: Route },
  { path: '/what-if', name: 'What If?', icon: GitBranch, group: 'YOUR NEXT CHAPTER' },
  { path: '/proof', name: 'My Proof', icon: ShieldCheck },
  { path: '/opportunities', name: 'Opportunities', icon: BriefcaseBusiness },
  { path: '/mentor', name: 'AI Career Mentor', icon: Sparkles },
];
export default function Layout({ children }: { children: ReactNode }) {
  const [location, navigate] = useLocation(); const { state, mode, user, syncing, resetDemo, login, logout, update, activity, enterDemo } = useCareer();
  const contentRef = useRef<HTMLElement>(null);
  const [mobile, setMobile] = useState(false); const [search, setSearch] = useState(false); const [query, setQuery] = useState(''); const [notifications, setNotifications] = useState(false); const [lost, setLost] = useState(false); const [reason, setReason] = useState(''); const [account, setAccount] = useState(false); const [reset, setReset] = useState(false);
  const current = nav.find(n => n.path === location)?.name || 'My CareerTwin'; const level = getLevel(state.xp);
  const struggles = ["I don't know what career to choose.", "I don't know what skills to learn.", "I don't know what projects to build.", "I don't know if I'm good enough.", "I don't know where to start."];
  const selectedReason = reason || state.rescue?.reason || ''; const plan = selectedReason ? rescuePlan(state, selectedReason) : [];
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setSearch(true); } };
    window.addEventListener('keydown', handleKey); return () => window.removeEventListener('keydown', handleKey);
  }, []);
  useEffect(() => { contentRef.current?.scrollTo({ top: 0, behavior: 'auto' }); }, [location]);
  return <div className="app-shell">
    {mobile && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setMobile(false)}/>}
    <aside className={`sidebar ${mobile ? 'is-open' : ''}`}><Link href="/" className="brand-link"><Brand/></Link><div className="workspace-tag"><span className="live-dot"/>YOUR CAREER, EVOLVING</div><nav>{nav.map(n => <div key={n.path}>{n.group && <span className="nav-group">{n.group}</span>}<Link href={n.path} onClick={() => setMobile(false)} className={`nav-item ${location === n.path ? 'active' : ''}`}><n.icon size={18}/><span>{n.name}</span>{n.badge && <b>{n.badge}</b>}</Link></div>)}</nav>
      <div className="sidebar-bottom"><button className="lost-button" onClick={() => setLost(true)}><span className="lost-icon"><LifeBuoy size={19}/></span><span><strong>Feeling a little lost?</strong><small>I'M LOST · Find my next step</small></span><ArrowUpRight size={16}/></button><button className="profile-button" onClick={() => setAccount(!account)}><span className="avatar">{state.profile.name.split(' ').map(s => s[0]).slice(0, 2).join('')}</span><span><strong>{state.profile.name}</strong><small>{mode === 'demo' ? 'Demo workspace' : 'Personal workspace'}</small></span><ChevronDown size={16}/></button>{account && <div className="account-menu"><button onClick={() => { navigate('/my-profile'); setAccount(false); }}>My CareerTwin <ArrowUpRight size={14}/></button><button onClick={() => { navigate('/onboarding'); setAccount(false); }}>Build a new Twin</button>{mode === 'demo' ? <><button onClick={login}>Sign up / Log in</button><button onClick={() => { setReset(true); setAccount(false); }}>Reset demo <RotateCcw size={14}/></button></> : <button onClick={logout}>Log out <LogOut size={14}/></button>}</div>}</div>
    </aside>
    <div className="main-shell"><header className="topbar"><div className="breadcrumb"><button className="mobile-menu" aria-label="Open navigation" onClick={() => setMobile(true)}><Menu size={22}/></button><span>Workspace</span><ChevronRight size={13}/><strong>{current}</strong></div><div className="topbar-actions"><button className="search-button" onClick={() => setSearch(true)}><Search size={15}/><span>Search your workspace</span><kbd>⌘ K</kbd></button><span className="topbar-separator"/><button className="notification-button" aria-label="View notifications" onClick={() => setNotifications(true)}><Bell size={19}/><i/></button><button className="top-avatar" onClick={() => navigate('/my-profile')}>{state.profile.name.split(' ').map(s => s[0]).slice(0, 2).join('')}</button></div></header>
      <main className="content" ref={contentRef}>{children}<footer className="app-footer"><span><span className="live-dot"/>{syncing ? 'Saving your progress…' : mode === 'demo' ? 'Demo progress saved on this device' : 'Your CareerTwin is evolving'}</span><span>Not predicting your future. Helping you build it.</span></footer></main>
    </div>
    <Modal open={search} onClose={() => setSearch(false)} title="Search your workspace" description="Find your next step, not another tab."><div className="search-input"><Search size={19}/><input autoFocus placeholder="Try simulations, proof, opportunities…" value={query} onChange={e => setQuery(e.target.value)}/></div><div className="search-results">{nav.filter(n => n.name.toLowerCase().includes(query.toLowerCase())).map(n => <button key={n.path} onClick={() => { navigate(n.path); setSearch(false); setQuery(''); }}><n.icon size={19}/>{n.name}<ArrowUpRight size={17}/></button>)}</div></Modal>
    <Modal open={notifications} onClose={() => setNotifications(false)} title="Your latest updates" description="Small steps are turning into real evidence."><div className="notification-list"><div><Sparkles size={20}/><span><strong>Your next mission is ready</strong><p>Build a little evidence for {state.profile.target} today.</p></span></div>{state.history.slice(-3).reverse().map(h => <div key={h.id}><Check size={20}/><span><strong>Readiness: {h.previous}% → {h.current}%</strong><p>{h.reason}</p></span></div>)}<Btn onClick={() => { setNotifications(false); navigate('/roadmap'); }}>Open my roadmap <ArrowUpRight size={16}/></Btn></div></Modal>
    <Modal open={lost} onClose={() => setLost(false)} title={selectedReason ? 'A fresh start. Seven small steps.' : 'What are you struggling with?'} description="I'M LOST · No pressure. Just a practical path forward." wide>
      {!selectedReason ? <div className="struggle-options">{struggles.map(s => <button key={s} onClick={() => { setReason(s); update(v => ({ ...v, rescue: { reason: s, completed: [] } })); }}>{s}<ChevronRight size={17}/></button>)}</div> : <><Pill>{selectedReason}</Pill><div className="rescue-days">{plan.map(day => { const done = state.rescue?.completed.includes(day.day) || false; return <button key={day.day} className={done ? 'done' : ''} onClick={() => { if (!done) { activity({ id: `rescue-${selectedReason}-${day.day}`, kind: 'rescue', title: day.title, skills: ['Career Knowledge'] }); update(v => ({ ...v, rescue: { reason: selectedReason, completed: [...(v.rescue?.completed || []), day.day] } })); } }}><span className="day-number">{done ? <Check size={16}/> : `0${day.day}`}</span><span><strong>{day.title}</strong><small>{day.description}</small></span><span className="day-label">DAY {day.day}</span></button>; })}</div><button className="text-action" onClick={() => { setReason(''); update(v => ({ ...v, rescue: null })); }}>Choose a different focus</button></>}
    </Modal>
    <Modal open={reset} onClose={() => setReset(false)} title="Reset the demo workspace?" description="This clears this device's demo progress, projects, and activities. Your signed-in account is not affected."><div className="modal-actions"><Btn variant="secondary" onClick={() => setReset(false)}>Keep progress</Btn><Btn onClick={() => { resetDemo(); setReset(false); }}>Reset to 67%</Btn></div></Modal>
  </div>;
}
