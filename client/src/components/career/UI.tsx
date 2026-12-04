import type { ReactNode, ButtonHTMLAttributes } from 'react';
import { ArrowUpRight, X, Sparkles, Check, ArrowRight } from 'lucide-react';
import { RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ResponsiveContainer, Tooltip } from 'recharts';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { getDNA } from '@shared/careerEngine';
import type { CareerState } from '@shared/careerTypes';

export function Brand({ small = false }: { small?: boolean }) { return <div className="brand"><span className="brand-icon"><svg width="29" height="29" viewBox="0 0 32 32" fill="none"><path d="M10 22C2 17 8 3 17 8L24 12C32 17 25 29 18 25L10 20" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round"/><path d="M21 10C29 15 23 29 14 24L7 20C-1 15 6 3 14 7L22 12" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round"/></svg></span>{!small && <span>Career<span className="brand-light">Twin</span><i /></span>}</div>; }
export function Btn({ children, variant = 'primary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' }) { return <button className={`btn btn-${variant} ${className}`} {...props}>{children}</button>; }
export function Card({ children, className = '' }: { children: ReactNode; className?: string }) { return <section className={`card ${className}`}>{children}</section>; }
export function CardHead({ icon, title, action, onAction }: { icon?: ReactNode; title: string; action?: string; onAction?: () => void }) { return <div className="card-head"><h3>{icon}<span>{title}</span></h3>{action && <button className="text-action" onClick={onAction}>{action}<ArrowUpRight size={14}/></button>}</div>; }
export function Pill({ children, tone = 'purple' }: { children: ReactNode; tone?: 'purple' | 'green' | 'amber' | 'gray' }) { return <span className={`pill pill-${tone}`}>{children}</span>; }
export function Progress({ value, tone = 'purple' }: { value: number; tone?: string }) { return <div className="progress-track"><span className={`progress-fill ${tone}`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }}/></div>; }
export function DNAChart({ state, full = false, before }: { state: CareerState; full?: boolean; before?: CareerState }) {
  const dna = getDNA(state);
  const prior = before ? getDNA(before) : [];
  const data = (full ? dna : dna.slice(0, 6)).map(indicator => ({
    name: indicator.name === 'Technical Skills' ? 'Technical' : indicator.name === 'Analytical Thinking' ? 'Analytical' : indicator.name === 'Problem Solving' ? 'Problem solving' : indicator.name,
    value: indicator.score, previous: prior.find(item => item.name === indicator.name)?.score,
  }));
  return <div className={`dna-chart ${full ? 'full' : ''}`}><ResponsiveContainer width="100%" height="100%"><RadarChart data={data} outerRadius={before ? '59%' : '65%'}>
    <PolarGrid stroke="#33333f"/><PolarAngleAxis dataKey="name" tick={{ fill: '#93939f', fontSize: before ? 8 : 10 }}/><PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false}/>
    {before && <Radar name="Before" dataKey="previous" stroke="#8c829c" strokeDasharray="4 4" fillOpacity={0} isAnimationActive={false}/>}
    <Radar name="Current" dataKey="value" stroke="#a69aff" fill="#9e8cff" fillOpacity={0.22} strokeWidth={2} dot={{ r: 3, fill: '#bcafff' }} animationDuration={800}/>
    <Tooltip contentStyle={{ background: '#20202b', border: '1px solid #3a374b', borderRadius: 9, color: '#fff' }}/>
  </RadarChart></ResponsiveContainer></div>;
}
export function ReadinessRing({ value, size = 155 }: { value: number; size?: number }) { const radius = 62; const circumference = 2 * Math.PI * radius; return <div className="readiness-ring" style={{ width: size, height: size }}><svg viewBox="0 0 150 150"><defs><linearGradient id="score-gradient" x1="0" y1="1" x2="1" y2="0"><stop stopColor="#7762e8"/><stop offset="1" stopColor="#c1b0ff"/></linearGradient></defs><circle cx="75" cy="75" r={radius} fill="none" stroke="#2a2638" strokeWidth="9"/><circle cx="75" cy="75" r={radius} fill="none" stroke="url(#score-gradient)" strokeWidth="9" strokeDasharray={`${value / 100 * circumference} ${circumference}`} strokeLinecap="round" transform="rotate(-90 75 75)"/></svg><div><strong>{value}<small>%</small></strong><span>CAREER READY</span></div></div>; }
export function PageHeading({ eyebrow, title, subtitle, action }: { eyebrow?: string; title: string; subtitle: string; action?: ReactNode }) { return <div className="page-heading"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h1>{title}</h1><p>{subtitle}</p></div>{action}</div>; }
export function Modal({ open, onClose, title, description, children, wide = false }: { open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; wide?: boolean }) { return <Dialog open={open} onOpenChange={value => !value && onClose()}><DialogContent className={`ct-dialog ${wide ? 'wide' : ''}`}><DialogTitle>{title}</DialogTitle><DialogDescription>{description || 'Build your next piece of career evidence.'}</DialogDescription>{children}</DialogContent></Dialog>; }
export function Empty({ title, description, action }: { title: string; description: string; action?: ReactNode }) { return <div className="empty-state"><Sparkles size={28}/><h3>{title}</h3><p>{description}</p>{action}</div>; }
export function TaskCheck({ done, children, onClick }: { done: boolean; children: ReactNode; onClick: () => void }) { return <button className={`task-check ${done ? 'done' : ''}`} onClick={onClick}><span className="check-box">{done && <Check size={13}/>}</span><span>{children}</span>{!done && <ArrowRight size={15}/>}</button>; }
export function Field({ label, children }: { label: string; children: ReactNode }) { return <label className="field"><span>{label}</span>{children}</label>; }
