import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'wouter';
import { toast } from 'sonner';
import { useAuth } from '@/_core/hooks/useAuth';
import { trpc } from '@/lib/trpc';
import { applyActivity, calculateReadiness, createDemo, createNew } from '@shared/careerEngine';
import type { Activity, CareerState, Profile, Skill } from '@shared/careerTypes';

const DEMO_KEY = 'careertwin-demo-v1';
function validState(value: unknown): value is CareerState {
  if (!value || typeof value !== 'object') return false;
  const state = value as CareerState;
  return state.version === 1 && typeof state.profile?.name === 'string' && !!state.factors && ['skills', 'projects', 'evidence', 'completed', 'simulationResults', 'history', 'savedOpportunities'].every(key => Array.isArray(state[key as keyof CareerState]));
}
function readDemo(): CareerState {
  try { const saved: unknown = JSON.parse(localStorage.getItem(DEMO_KEY) || 'null'); if (validState(saved)) return saved; } catch {}
  return createDemo();
}
function freshState(name: string): CareerState {
  const state = createNew({ name, college: '', degree: '', year: '', branch: '', target: '', careers: [], interests: [], dailyHours: 1, learningStyle: 'Hands-on', environment: '', location: '', internship: '' }, []);
  state.onboardingComplete = false;
  return state;
}
interface LocalBuffer { state: CareerState; pending: boolean }
function readBuffer(userId: number): LocalBuffer | null {
  try {
    const saved = JSON.parse(localStorage.getItem(`careertwin-account-${userId}`) || 'null');
    if (validState(saved?.state)) return saved;
    if (validState(saved)) return { state: saved, pending: true };
  } catch {}
  return null;
}
function writeBuffer(userId: number, state: CareerState, pending: boolean) {
  try { localStorage.setItem(`careertwin-account-${userId}`, JSON.stringify({ state, pending })); }
  catch { toast.error('Device storage is unavailable. Cloud saving will still be attempted.'); }
}
interface CareerContextValue {
  state: CareerState; mode: 'demo' | 'account'; ready: number; loading: boolean; syncing: boolean; user: ReturnType<typeof useAuth>['user'];
  loadError: boolean; retryLoad: () => void;
  update: (fn: (state: CareerState) => CareerState) => void; activity: (value: Activity) => void;
  resetDemo: () => void; enterDemo: () => void; activateAccount: () => void;
  login: () => void; logout: () => Promise<void>;
  buildTwin: (profile: Profile, skills: Skill[]) => void; saveProfile: (profile: Profile) => void;
}
const CareerContext = createContext<CareerContextValue | null>(null);
export function CareerProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const [, navigate] = useLocation();
  const [mode, setMode] = useState<'demo' | 'account'>(() => {
    try { return localStorage.getItem('careertwin-mode') === 'demo' ? 'demo' : 'account'; } catch { return 'account'; }
  });
  const [state, setState] = useState<CareerState>(() => mode === 'demo' ? readDemo() : freshState(''));
  const [restored, setRestored] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const loadedUser = useRef<number | null>(null);
  const saveTail = useRef<Promise<void>>(Promise.resolve());
  const live = useRef({ mode, userId: auth.user?.id, state });
  live.current = { mode, userId: auth.user?.id, state };
  const utils = trpc.useUtils();
  const load = trpc.career.load.useQuery({ viewerId: auth.user?.id || 1 }, {
    enabled: mode === 'account' && !!auth.user,
    retry: 1,
    refetchOnWindowFocus: false,
  });
  const save = trpc.career.save.useMutation();
  useEffect(() => { try { localStorage.setItem('careertwin-mode', mode); } catch {} }, [mode]);
  useEffect(() => {
    if (mode !== 'account' || !auth.user || loadedUser.current === auth.user.id) return;
    if (load.isSuccess && !load.isFetching) {
      const buffer = readBuffer(auth.user.id);
      const next = (buffer?.pending ? buffer.state : load.data) || freshState(auth.user.name || '');
      setState(next);
      loadedUser.current = auth.user.id;
      setRestored(true);
      if (buffer?.pending) toast.info('Recovered your unsynced device progress. Cloud save will retry.');
    }
  }, [mode, auth.user, load.data, load.isSuccess, load.isFetching]);
  const queueSave = (snapshot: CareerState, userId: number) => {
    const work = saveTail.current.then(async () => {
      if (live.current.mode !== 'account' || live.current.userId !== userId) return;
      setSyncing(true);
      await save.mutateAsync({ state: snapshot });
      const buffer = readBuffer(userId);
      if (buffer && JSON.stringify(buffer.state) === JSON.stringify(snapshot)) writeBuffer(userId, snapshot, false);
      utils.career.load.setData({ viewerId: userId }, snapshot);
    });
    saveTail.current = work.catch(() => {}).finally(() => setSyncing(false));
    return work;
  };
  useEffect(() => {
    if (mode === 'demo') {
      try { localStorage.setItem(DEMO_KEY, JSON.stringify(state)); }
      catch { toast.error('Browser storage is unavailable. Keep this tab open to retain demo progress.'); }
      return;
    }
    if (!restored || !auth.user || loadedUser.current !== auth.user.id) return;
    const userId = auth.user.id;
    writeBuffer(userId, state, true);
    const timer = setTimeout(() => {
      void queueSave(state, userId).catch(() => toast.error('Cloud save failed. Changes remain on this device and will retry on your next login.'));
    }, 700);
    return () => clearTimeout(timer);
  }, [state, mode, restored, auth.user?.id]);
  const update = (fn: (value: CareerState) => CareerState) => setState(fn);
  const activity = (value: Activity) => setState(previous => {
    const next = applyActivity(previous, value);
    if (next !== previous) {
      const change = calculateReadiness(next) - calculateReadiness(previous);
      toast.success(`${value.title} complete`, { description: `${next.xp - previous.xp > 0 ? `+${next.xp - previous.xp} XP · ` : ''}CareerTwin updated${change ? ` · ${change > 0 ? '+' : ''}${change} readiness` : ''}` });
    }
    return next;
  });
  const enterDemo = () => {
    loadedUser.current = null;
    setRestored(false);
    setState(readDemo());
    setMode('demo');
  };
  const activateAccount = () => {
    loadedUser.current = null;
    setRestored(false);
    setState(freshState(auth.user?.name || ''));
    setMode('account');
    void utils.career.load.invalidate();
  };
  const login = () => {
    if (auth.user) { activateAccount(); navigate('/'); }
    else navigate('/auth');
  };
  const logout = async () => {
    const userId = auth.user?.id;
    let saved = false;
    if (userId && restored) {
      try { await queueSave(live.current.state, userId); saved = true; }
      catch { toast.info('Offline changes remain on this device and can sync when you sign in again.'); }
    }
    try {
      await auth.logout();
      if (userId && saved) { try { localStorage.removeItem(`careertwin-account-${userId}`); } catch {} }
      loadedUser.current = null;
      setRestored(false);
      setState(freshState(''));
      setMode('account');
      navigate('/auth');
      toast.success('Signed out of your private workspace.');
    } catch { toast.error('Sign-out failed. Please retry.'); }
  };
  return <CareerContext.Provider value={{
    state, mode, ready: calculateReadiness(state),
    loading: mode === 'account' && (auth.loading || (!!auth.user && (!restored || loadedUser.current !== auth.user.id))),
    loadError: mode === 'account' && !!auth.user && loadedUser.current !== auth.user.id && load.isError,
    retryLoad: () => { void load.refetch(); }, syncing, user: auth.user,
    update, activity, enterDemo, activateAccount, login, logout,
    resetDemo: () => { setState(createDemo()); toast.success('Demo reset to 67% readiness'); },
    buildTwin: (profile, skills) => { setState(createNew(profile, skills)); toast.success('Your CareerTwin is ready. Let’s build the evidence.'); },
    saveProfile: profile => { setState(value => ({ ...value, profile })); toast.success('Profile updated'); },
  }}>{children}</CareerContext.Provider>;
}
export function useCareer() { const value = useContext(CareerContext); if (!value) throw new Error('CareerProvider missing'); return value; }
