import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/_core/hooks/useAuth';
import { trpc } from '@/lib/trpc';
import { startLogin } from '@/const';
import { applyActivity, calculateReadiness, createDemo, createNew } from '@shared/careerEngine';
import type { Activity, CareerState, Profile, Skill } from '@shared/careerTypes';

const DEMO_KEY = 'careertwin-demo-v1';
function validState(value: unknown): value is CareerState {
  if (!value || typeof value !== 'object') return false;
  const s = value as CareerState;
  return s.version === 1 && typeof s.profile?.name === 'string' && !!s.factors && ['skills', 'projects', 'evidence', 'completed', 'simulationResults', 'history', 'savedOpportunities'].every(key => Array.isArray(s[key as keyof CareerState]));
}
function readDemo(): CareerState {
  try { const saved: unknown = JSON.parse(localStorage.getItem(DEMO_KEY) || 'null'); if (validState(saved)) return saved; } catch {}
  return createDemo();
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
  try { localStorage.setItem(`careertwin-account-${userId}`, JSON.stringify({ state, pending })); } catch { toast.error('Device storage is unavailable. Cloud saving will still be attempted.'); }
}
interface CareerContextValue {
  state: CareerState; mode: 'demo' | 'account'; ready: number; loading: boolean; syncing: boolean; user: ReturnType<typeof useAuth>['user'];
  loadError: boolean; retryLoad: () => void;
  update: (fn: (state: CareerState) => CareerState) => void; activity: (value: Activity) => void; resetDemo: () => void; enterDemo: () => void;
  login: () => void; logout: () => Promise<void>; buildTwin: (profile: Profile, skills: Skill[]) => void; saveProfile: (profile: Profile) => void;
}
const CareerContext = createContext<CareerContextValue | null>(null);
export function CareerProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const [mode, setMode] = useState<'demo' | 'account'>(() => localStorage.getItem('careertwin-mode') === 'account' ? 'account' : 'demo');
  const [state, setState] = useState<CareerState>(readDemo);
  const [restored, setRestored] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const loadedUser = useRef<number | null>(null);
  const saveTail = useRef<Promise<void>>(Promise.resolve());
  const live = useRef({ mode, userId: auth.user?.id, state });
  live.current = { mode, userId: auth.user?.id, state };
  const utils = trpc.useUtils();
  const queryInput = { viewerId: auth.user?.id || 1 };
  const load = trpc.career.load.useQuery(queryInput, { enabled: mode === 'account' && !!auth.user, retry: 1, refetchOnWindowFocus: false });
  const save = trpc.career.save.useMutation();
  useEffect(() => { localStorage.setItem('careertwin-mode', mode); }, [mode]);
  useEffect(() => {
    if (mode !== 'account' || !auth.user || loadedUser.current === auth.user.id) return;
    if (load.isSuccess && !load.isFetching) {
      const buffer = readBuffer(auth.user.id);
      let next = buffer?.pending ? buffer.state : load.data;
      if (!next) {
        next = createNew({ ...createDemo().profile, name: auth.user.name || '', college: '', careers: [], interests: [] }, []);
        next.onboardingComplete = false;
      }
      setState(next); loadedUser.current = auth.user.id; setRestored(true);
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
      try { localStorage.setItem(DEMO_KEY, JSON.stringify(state)); } catch { toast.error('Browser storage is unavailable. Keep this tab open to retain demo progress.'); }
      return;
    }
    if (!restored || !auth.user || loadedUser.current !== auth.user.id) return;
    const userId = auth.user.id;
    writeBuffer(userId, state, true);
    const timer = setTimeout(() => { void queueSave(state, userId).catch(() => toast.error('Cloud save failed. Changes remain on this device and will retry on your next login.')); }, 700);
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
  const enterDemo = () => { setMode('demo'); setState(readDemo()); setRestored(false); loadedUser.current = null; };
  const login = () => {
    if (auth.user) { loadedUser.current = null; setRestored(false); setMode('account'); void utils.career.load.invalidate({ viewerId: auth.user.id }); }
    else {
      localStorage.setItem('careertwin-mode', 'account');
      try { startLogin(); } catch (e) { localStorage.setItem('careertwin-mode', 'demo'); toast.error(e instanceof Error ? e.message : 'Unable to start login'); }
    }
  };
  const logout = async () => {
    if (auth.user && restored) {
      try { await queueSave(live.current.state, auth.user.id); }
      catch { toast.info('Offline changes remain on this device and can sync when you sign in again.'); }
    }
    try { await auth.logout(); enterDemo(); toast.success('Signed out of your private workspace.'); }
    catch { toast.error('Sign-out failed. Please retry.'); }
  };
  return <CareerContext.Provider value={{ state, mode, ready: calculateReadiness(state), loading: mode === 'account' && (auth.loading || (!!auth.user && (!restored || loadedUser.current !== auth.user.id))), loadError: mode === 'account' && !!auth.user && !restored && load.isError, retryLoad: () => { void load.refetch(); }, syncing, user: auth.user, update, activity, enterDemo, login, logout, resetDemo: () => { setState(createDemo()); toast.success('Demo reset to 67% readiness'); }, buildTwin: (profile, skills) => { setState(createNew(profile, skills)); toast.success('Your CareerTwin is ready. Let’s build the evidence.'); }, saveProfile: profile => { setState(s => ({ ...s, profile })); toast.success('Profile updated'); } }}>{children}</CareerContext.Provider>;
}
export function useCareer() { const value = useContext(CareerContext); if (!value) throw new Error('CareerProvider missing'); return value; }
