import { lazy, Suspense, useEffect } from 'react';
import { Route, Switch, useLocation } from 'wouter';
import { Loader2, Sparkles, ArrowRight } from 'lucide-react';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import ErrorBoundary from '@/components/ErrorBoundary';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { CareerProvider, useCareer } from '@/contexts/CareerContext';
import Layout from '@/components/career/Layout';
import { Brand, Btn, Card } from '@/components/career/UI';
import Dashboard from '@/pages/Dashboard';
import NotFound from '@/pages/NotFound';
import './pages.css';
const Explore = lazy(() => import('@/pages/Explore'));
const Simulations = lazy(() => import('@/pages/Simulations'));
const Skills = lazy(() => import('@/pages/Skills'));
const Roadmap = lazy(() => import('@/pages/Roadmap'));
const WhatIf = lazy(() => import('@/pages/WhatIf'));
const Proof = lazy(() => import('@/pages/Proof'));
const Opportunities = lazy(() => import('@/pages/Opportunities'));
const Mentor = lazy(() => import('@/pages/Mentor'));
const Profile = lazy(() => import('@/pages/Profile'));
const PublicProfile = lazy(() => import('@/pages/PublicProfile'));
const Onboarding = lazy(() => import('@/pages/Onboarding'));
function Workspace() {
  const { state, mode, user, loading, loadError, retryLoad, login, enterDemo } = useCareer(); const [location, navigate] = useLocation();
  useEffect(() => { if (mode === 'account' && user && !loading && !state.onboardingComplete && location !== '/onboarding') navigate('/onboarding'); }, [mode, user, loading, state.onboardingComplete, location]);
  if (loadError) return <div className="auth-gate"><Brand/><Card><h1>Let's reconnect your Twin.</h1><p>We couldn't load your cloud workspace. Retry the connection, or explore the separate demo without changing your account data.</p><Btn onClick={retryLoad}>Retry cloud connection</Btn><Btn variant="secondary" onClick={enterDemo}>Open demo instead</Btn></Card></div>;
  if (loading) return <div className="loading-state"><Loader2 size={24}/>Loading your CareerTwin…</div>;
  if (mode === 'account' && !user) return <div className="auth-gate"><Brand/><Card><Sparkles size={35}/><h1>Build evidence for your future.</h1><p>Don't choose a career based on a quiz. Experience it, build the skills, and prove you're ready.</p><Btn onClick={login}>Sign up / Log in securely <ArrowRight size={17}/></Btn><Btn variant="secondary" onClick={enterDemo}>Try CareerTwin Demo</Btn><small>Account sign-in uses Manus. Demo access needs no account.</small></Card></div>;
  return <Layout><Suspense fallback={<div className="loading-state"><Loader2 size={22}/>Opening your workspace…</div>}><Switch><Route path="/" component={Dashboard}/><Route path="/explore" component={Explore}/><Route path="/simulations" component={Simulations}/><Route path="/skills" component={Skills}/><Route path="/roadmap" component={Roadmap}/><Route path="/what-if" component={WhatIf}/><Route path="/proof" component={Proof}/><Route path="/opportunities" component={Opportunities}/><Route path="/mentor" component={Mentor}/><Route path="/my-profile" component={Profile}/><Route path="/onboarding" component={Onboarding}/><Route path="/404" component={NotFound}/><Route component={NotFound}/></Switch></Suspense></Layout>;
}
export default function App() { return <ErrorBoundary><ThemeProvider defaultTheme="dark"><TooltipProvider><Toaster/><CareerProvider><Switch><Route path="/profile/:slug"><Suspense fallback={<div className="loading-state"><Loader2/>Loading public profile…</div>}><PublicProfile/></Suspense></Route><Route><Workspace/></Route></Switch></CareerProvider></TooltipProvider></ThemeProvider></ErrorBoundary>; }
