export type EvidenceStatus = 'Self-reported' | 'Activity-based' | 'Assessment-based' | 'Repository-based';
export interface Skill { id: string; name: string; score: number; level: 'Beginner' | 'Intermediate' | 'Advanced'; lastPracticed: string; }
export interface Project { id: string; name: string; description: string; technologies: string[]; role: string; githubUrl: string; demoUrl: string; type: string; date: string; skills: string[]; }
export interface Evidence { id: string; title: string; skills: string[]; status: EvidenceStatus; date: string; sourceId: string; }
export interface Profile { name: string; college: string; degree: string; year: string; branch: string; target: string; careers: string[]; interests: string[]; dailyHours: number; learningStyle: string; environment: string; location: string; internship: string; }
export interface Factors { skills: number; projects: number; problemSolving: number; simulation: number; consistency: number; communication: number; }
export interface ScoreEvent { id: string; previous: number; current: number; reason: string; date: string; }
export type ImpactSkill = 'Analytical' | 'Technical' | 'Problem Solving' | 'Communication' | 'Career Knowledge';
export type SkillImpacts = Record<ImpactSkill, number>;
export interface DecisionAnalysis { verdict: 'strong' | 'mixed' | 'weak'; explanation: string; better_approach: string; skill_impacts: SkillImpacts; }
export interface MissionFeedback { id: string; answer: string; good: string; improvement: string; source: 'ai' | 'fallback'; }
export interface SimulationResult { stage: number; choice: number; quality: number; completedAt: string; impacts?: SkillImpacts; analysis?: DecisionAnalysis; analysisSource?: 'ai' | 'fallback'; }
export interface ReadinessGroup { label: 'Skills' | 'Projects' | 'Evidence' | 'Simulations'; weight: number; value: number; contribution: number; details: string; }
export interface ReadinessBreakdown { score: number; total: number; groups: ReadinessGroup[]; }
export interface CareerState { version: 1; profile: Profile; skills: Skill[]; projects: Project[]; evidence: Evidence[]; factors: Factors; xp: number; streak: number; completed: string[]; simulationResults: SimulationResult[]; history: ScoreEvent[]; savedOpportunities: string[]; rescue: { reason: string; completed: number[] } | null; onboardingComplete: boolean; missionFeedback?: MissionFeedback[]; }
export interface CareerPath { id: string; name: string; category: string; description: string; responsibilities: string[]; skills: string[]; foundations: string[]; projects: string[]; opportunities: string[]; }
export interface Gap { name: string; score: number; target: number; importance: number; reason: string; action: string; }
export interface DNAIndicator { name: string; score: number; explanation: string; }
export interface Opportunity { id: string; title: string; company: string; category: string; location: string; duration: string; skills: string[]; description: string; }
export interface RoadmapLevel { id: string; title: string; subtitle: string; hours: number; skills: string[]; tasks: { id: string; title: string; type: 'Task' | 'Project' | 'Assessment'; skill: string }[]; }
export type Activity = { id: string; kind: 'mission' | 'task' | 'assessment' | 'revival' | 'rescue' | 'project'; title: string; skills: string[]; project?: Project } | { id: string; kind: 'simulation'; stage: number; choice: number; title: string; skills: string[]; quality?: number; analysis?: DecisionAnalysis; analysisSource?: 'ai' | 'fallback'; impacts?: SkillImpacts };
