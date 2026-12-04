import { useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  Clock3,
  Compass,
  GitCompareArrows,
  GraduationCap,
  Lightbulb,
  Search,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { useCareer } from "@/contexts/CareerContext";
import { Btn, Card, Modal, Pill, Progress } from "@/components/career/UI";
import { careers, getGaps } from "@shared/careerEngine";
import type { CareerPath, Gap } from "@shared/careerTypes";
import "./explore.css";

const categories = [
  "All paths",
  ...Array.from(new Set(careers.map(career => career.category))),
];
const normalize = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const skillAliases: Record<string, string[]> = {
  statistics: ["statistics", "mathematics", "math", "probability"],
  mathematics: ["mathematics", "math", "statistics", "probability"],
  "machine learning": [
    "machine learning",
    "ml",
    "machine learning fundamentals",
  ],
  "machine learning fundamentals": [
    "machine learning",
    "ml",
    "machine learning fundamentals",
  ],
  programming: ["programming", "python", "c", "coding"],
  "git github": ["git github", "git", "github"],
  "data analysis": ["data analysis", "data analytics", "analytics"],
};
const termsFor = (name: string) =>
  skillAliases[normalize(name)] ?? [normalize(name)];
const matchesSkill = (left: string, right: string) => {
  const leftTerms = termsFor(left);
  const rightTerms = termsFor(right);
  return leftTerms.some(a =>
    rightTerms.some(
      b =>
        a === b ||
        (a.length > 4 && b.length > 4 && (a.includes(b) || b.includes(a)))
    )
  );
};

function skillFor(state: ReturnType<typeof useCareer>["state"], name: string) {
  return state.skills.find(skill => matchesSkill(skill.name, name));
}
function evidenceFor(
  state: ReturnType<typeof useCareer>["state"],
  name: string
) {
  return state.evidence.filter(entry =>
    entry.skills.some(skill => matchesSkill(skill, name))
  );
}
function estimateGapHours(gaps: Gap[]) {
  return gaps.reduce(
    (total, gap) =>
      total +
      Math.max(3, Math.ceil(Math.max(0, gap.target - gap.score) / 10) * 3),
    0
  );
}
function pathCoverage(
  state: ReturnType<typeof useCareer>["state"],
  career: CareerPath
) {
  if (!career.skills.length) return 0;
  const scores = career.skills.map(
    name => (Math.min(65, skillFor(state, name)?.score ?? 0) / 65) * 100
  );
  return Math.round(
    scores.reduce((sum, score) => sum + score, 0) / scores.length
  );
}
function bridgeProjects(gaps: Gap[], career: CareerPath) {
  const names = new Set(gaps.map(gap => normalize(gap.name)));
  const direct = career.projects.filter(
    project =>
      names.size === 0 ||
      [...names].some(name => normalize(project).includes(name.split(" ")[0]))
  );
  return [
    ...direct,
    ...career.projects.filter(project => !direct.includes(project)),
  ].slice(0, 2);
}

export default function Explore() {
  const { state, ready, saveProfile } = useCareer();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All paths");
  const [selectedCareer, setSelectedCareer] = useState<CareerPath | null>(null);
  const [switchCareer, setSwitchCareer] = useState<CareerPath | null>(null);
  const [compareMode, setCompareMode] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  const visible = useMemo(
    () =>
      careers.filter(career => {
        const matchesCategory =
          category === "All paths" || career.category === category;
        const query = search.trim().toLowerCase();
        const matchesQuery =
          !query ||
          [career.name, career.category, career.description, ...career.skills]
            .join(" ")
            .toLowerCase()
            .includes(query);
        return matchesCategory && matchesQuery;
      }),
    [category, search]
  );
  const compareCareers = careers.filter(career =>
    compareIds.includes(career.id)
  );
  const currentCareer = careers.find(
    career => career.name === state.profile.target
  );

  const toggleCompare = (career: CareerPath) => {
    setCompareIds(current => {
      if (current.includes(career.id))
        return current.filter(id => id !== career.id);
      if (current.length >= 3) return current;
      return [...current, career.id];
    });
  };
  const requestTarget = (career: CareerPath) => {
    setCopied(false);
    if (career.name === state.profile.target) {
      saveProfile({
        ...state.profile,
        careers: [
          career.name,
          ...state.profile.careers.filter(name => name !== career.name),
        ],
      });
      setSelectedCareer(null);
      return;
    }
    setSwitchCareer(career);
  };
  const confirmTarget = () => {
    if (!switchCareer) return;
    saveProfile({
      ...state.profile,
      target: switchCareer.name,
      careers: [
        switchCareer.name,
        ...state.profile.careers.filter(name => name !== switchCareer.name),
      ],
    });
    setSelectedCareer(null);
    setSwitchCareer(null);
  };
  const sharedSkills =
    compareCareers.length > 1
      ? compareCareers[0].skills.filter(skill =>
          compareCareers
            .slice(1)
            .every(career =>
              career.skills.some(other => matchesSkill(skill, other))
            )
        )
      : [];

  return (
    <div className="ct-explore animate-in">
      <div className="page-heading explore-heading">
        <div>
          <span className="eyebrow">
            <Compass size={13} /> DISCOVER · YOUR NEXT CHAPTER
          </span>
          <h1>Careers are paths, not labels.</h1>
          <p>
            Explore real work, see where your current evidence fits, and choose
            a direction you can test one step at a time.
          </p>
        </div>
        <div className="explore-target">
          <span className="target-orb">
            <Target size={17} />
          </span>
          <span>
            <small>YOUR CURRENT TARGET</small>
            <strong>{state.profile.target || "Exploring"}</strong>
          </span>
          <Pill tone="green">{ready}% Twin readiness</Pill>
        </div>
      </div>

      <Card className="explore-intro">
        <div className="intro-orbit">
          <span />
          <span />
          <span />
        </div>
        <div className="intro-icon">
          <Sparkles size={19} />
        </div>
        <div className="intro-copy">
          <strong>Start with evidence, stay open to discovery.</strong>
          <p>
            Your skills and projects can transfer. Any fit number here is a
            learning indicator—not a hiring prediction or a promise.
          </p>
        </div>
        <button
          className={`compare-toggle ${compareMode ? "active" : ""}`}
          onClick={() => {
            const next = !compareMode;
            setCompareMode(next);
            if (next && !compareIds.length && currentCareer)
              setCompareIds([currentCareer.id]);
          }}
        >
          <GitCompareArrows size={16} />
          {compareMode ? "Exit compare" : "Compare paths"}
          <span>{compareMode ? "ON" : "UP TO 3"}</span>
        </button>
      </Card>

      <div className="explore-tools">
        <label className="explore-search">
          <Search size={17} />
          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Search careers, skills, or fields"
            aria-label="Search careers"
          />
          {search && (
            <button aria-label="Clear search" onClick={() => setSearch("")}>
              <X size={15} />
            </button>
          )}
        </label>
        <div
          className="explore-filters"
          role="group"
          aria-label="Filter by career category"
        >
          {categories.map(item => (
            <button
              key={item}
              className={category === item ? "active" : ""}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <span className="career-count">
          {visible.length} {visible.length === 1 ? "career" : "careers"}
          {compareMode && <b>{compareIds.length}/3 selected</b>}
        </span>
      </div>

      {visible.length ? (
        <div className="career-grid">
          {visible.map((career, index) => {
            const isTarget = career.name === state.profile.target;
            const selected = compareIds.includes(career.id);
            const score = isTarget ? ready : pathCoverage(state, career);
            const gaps = getGaps(state, career.name);
            const transferable = currentCareer
              ? career.skills.filter(skill =>
                  currentCareer.skills.some(current =>
                    matchesSkill(skill, current)
                  )
                ).length
              : 0;
            return (
              <Card
                key={career.id}
                className={`career-card ${isTarget ? "is-target" : ""} ${selected ? "is-selected" : ""}`}
              >
                <div className="career-card-top">
                  <span className={`career-index tone-${index % 4}`}>
                    0{index + 1}
                  </span>
                  <Pill tone={isTarget ? "green" : "purple"}>
                    {isTarget ? "YOUR TARGET" : career.category.toUpperCase()}
                  </Pill>
                  {compareMode && (
                    <label className="compare-check">
                      <input
                        type="checkbox"
                        checked={selected}
                        disabled={!selected && compareIds.length >= 3}
                        onChange={() => toggleCompare(career)}
                        aria-label={`${selected ? "Remove" : "Compare"} ${career.name}`}
                      />
                      <span>{selected ? <Check size={12} /> : "+"}</span>
                    </label>
                  )}
                </div>
                <button
                  className="career-title-button"
                  onClick={() => setSelectedCareer(career)}
                >
                  <span className="career-symbol">
                    {career.name
                      .split(/[ /-]/)
                      .filter(Boolean)
                      .slice(0, 2)
                      .map(word => word[0])
                      .join("")}
                  </span>
                  <span>
                    <strong>{career.name}</strong>
                    <small>{career.category}</small>
                  </span>
                  <ArrowUpRight size={17} />
                </button>
                <p className="career-description">{career.description}</p>
                <div className="career-skill-list">
                  {career.skills.slice(0, 4).map(skill => {
                    const owned = skillFor(state, skill);
                    return (
                      <span
                        key={skill}
                        className={owned && owned.score >= 50 ? "owned" : ""}
                      >
                        {owned && owned.score >= 50 && <Check size={10} />}{" "}
                        {skill}
                      </span>
                    );
                  })}
                  {career.skills.length > 4 && (
                    <span className="more-skills">
                      +{career.skills.length - 4}
                    </span>
                  )}
                </div>
                <div className="career-score-label">
                  <span>
                    {isTarget
                      ? "CareerTwin readiness"
                      : "Skill coverage estimate"}{" "}
                    <small>
                      {isTarget
                        ? "weighted Twin score"
                        : "skills vs. a 65% practice marker"}
                    </small>
                  </span>
                  <strong>{score}%</strong>
                </div>
                <Progress value={score} />
                <div className="career-card-foot">
                  <span>
                    <Lightbulb size={13} />
                    {gaps.length} focus {gaps.length === 1 ? "area" : "areas"}
                  </span>
                  {currentCareer && !isTarget && (
                    <span>
                      <GitCompareArrows size={13} />
                      {transferable} shared skills
                    </span>
                  )}
                </div>
                <div className="career-card-actions">
                  <button onClick={() => setSelectedCareer(career)}>
                    Explore path <ChevronRight size={15} />
                  </button>
                  {!isTarget && (
                    <button
                      className="target-link"
                      onClick={() => requestTarget(career)}
                    >
                      Set as target <ArrowRight size={14} />
                    </button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="explore-empty">
          <Search size={23} />
          <strong>No paths match that search.</strong>
          <p>Try a different skill or clear the category filter.</p>
          <Btn
            variant="secondary"
            onClick={() => {
              setSearch("");
              setCategory("All paths");
            }}
          >
            Show all careers
          </Btn>
        </Card>
      )}

      {compareMode && (
        <section className="comparison-section" aria-live="polite">
          <div className="section-title">
            <div>
              <span className="eyebrow">
                <GitCompareArrows size={13} /> SIDE-BY-SIDE VIEW
              </span>
              <h2>Compare what the work asks of you.</h2>
            </div>
            {compareIds.length > 0 && (
              <button
                className="clear-compare"
                onClick={() => setCompareIds([])}
              >
                Clear selection <X size={14} />
              </button>
            )}
          </div>
          {!compareCareers.length ? (
            <Card className="compare-empty">
              <GitCompareArrows size={20} />
              <span>
                <strong>Choose up to three paths above.</strong>
                <small>
                  Compare skill signals, gaps, time to prepare, and project
                  ideas.
                </small>
              </span>
            </Card>
          ) : (
            <>
              <div className="comparison-grid">
                {compareCareers.map(career => {
                  const isTarget = career.name === state.profile.target;
                  const gaps = getGaps(state, career.name);
                  const fit = isTarget ? ready : pathCoverage(state, career);
                  const hours = estimateGapHours(gaps);
                  return (
                    <Card key={career.id} className="comparison-card">
                      <div className="comparison-card-title">
                        <span>
                          <small>{career.category}</small>
                          <strong>{career.name}</strong>
                        </span>
                        <button
                          aria-label={`Remove ${career.name} from comparison`}
                          onClick={() => toggleCompare(career)}
                        >
                          <X size={15} />
                        </button>
                      </div>
                      <div className="comparison-fit">
                        <strong>{fit}%</strong>
                        <span>
                          {isTarget
                            ? "CareerTwin readiness"
                            : "skill coverage estimate"}
                          <small>
                            {isTarget
                              ? "Weighted Twin indicator"
                              : "Mean of required-skill scores, capped at 65%"}
                          </small>
                        </span>
                      </div>
                      <Progress value={fit} />
                      <div className="comparison-facts">
                        <div>
                          <span>Focus areas</span>
                          <strong>
                            {gaps.length ? gaps.length : "None flagged"}
                          </strong>
                        </div>
                        <div>
                          <span>Prep estimate</span>
                          <strong>
                            {gaps.length
                              ? `${hours}–${hours + Math.max(4, Math.round(hours * 0.25))} hrs`
                              : "Keep exploring"}
                          </strong>
                        </div>
                      </div>
                      <div className="comparison-list">
                        <small>TOP GAPS</small>
                        {gaps.slice(0, 3).map(gap => (
                          <span key={gap.name}>
                            <i />
                            {gap.name}
                          </span>
                        ))}
                        {!gaps.length && (
                          <span>
                            <Check size={12} />
                            No current engine-flagged gaps
                          </span>
                        )}
                      </div>
                      <div className="comparison-list project-list">
                        <small>BRIDGE PROJECT IDEAS</small>
                        {bridgeProjects(gaps, career).map(project => (
                          <span key={project}>
                            <ArrowRight size={12} />
                            {project}
                          </span>
                        ))}
                      </div>
                      <button
                        className="comparison-details"
                        onClick={() => setSelectedCareer(career)}
                      >
                        View personalized path <ArrowUpRight size={14} />
                      </button>
                    </Card>
                  );
                })}
              </div>
              {compareCareers.length > 1 && (
                <Card className="overlap-card">
                  <div className="overlap-icon">
                    <GitCompareArrows size={17} />
                  </div>
                  <div>
                    <strong>
                      {sharedSkills.length
                        ? `${sharedSkills.length} transferable skill${sharedSkills.length === 1 ? "" : "s"} shared across these paths`
                        : "Different skill mixes, same evidence-first approach"}
                    </strong>
                    <p>
                      {sharedSkills.length
                        ? sharedSkills.join(" · ")
                        : "Compare the work and choose a small project to test your curiosity before making a bigger commitment."}
                    </p>
                  </div>
                  <span className="overlap-metric">
                    {sharedSkills.length}
                    <small>in common</small>
                  </span>
                </Card>
              )}
            </>
          )}
          <p className="explore-note">
            Skill coverage is calculated from your current skill scores against
            a 65% practice marker; it is not the Career Readiness Score and does
            not measure employability. Preparation hours are broad planning
            estimates derived from gap size.
          </p>
        </section>
      )}

      <div className="explore-footer-note">
        <span>
          <Sparkles size={15} />
        </span>
        <p>
          Careers change. So can your plan. You can keep multiple interests and
          update your primary target whenever your evidence or curiosity shifts.
        </p>
      </div>

      <Modal
        open={!!selectedCareer}
        onClose={() => setSelectedCareer(null)}
        title={selectedCareer?.name ?? "Career details"}
        description={selectedCareer?.description}
        wide
      >
        {selectedCareer && (
          <div className="career-detail">
            <div className="detail-topline">
              <Pill>{selectedCareer.category}</Pill>
              <span>
                <BriefcaseBusiness size={14} />
                {selectedCareer.opportunities.length} entry routes to explore
              </span>
              <span>
                <Clock3 size={14} />
                Your pace, your timeline
              </span>
            </div>
            <div className="detail-summary">
              <div>
                <span className="detail-symbol">
                  {selectedCareer.name
                    .split(/[ /-]/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map(word => word[0])
                    .join("")}
                </span>
              </div>
              <div>
                <h3>What this work can look like</h3>
                <p>{selectedCareer.description}</p>
              </div>
            </div>
            <div className="detail-columns">
              <section className="detail-panel">
                <h3>
                  <Target size={15} />
                  Skills & your evidence
                </h3>
                <p className="detail-hint">
                  A snapshot of the signals you have recorded—not a proficiency
                  certification.
                </p>
                {selectedCareer.skills.map(name => {
                  const own = skillFor(state, name);
                  const evidence = evidenceFor(state, name);
                  return (
                    <div className="evidence-skill" key={name}>
                      <div className="evidence-skill-head">
                        <strong>{name}</strong>
                        <span>
                          {own
                            ? `${own.score}% · ${own.level}`
                            : "Not on profile"}
                        </span>
                      </div>
                      <Progress value={own?.score ?? 0} />
                      <div className="evidence-skill-proof">
                        {evidence.length ? (
                          evidence.slice(0, 2).map(item => (
                            <span key={item.id}>
                              <Check size={11} />
                              {item.title} <em>{item.status}</em>
                            </span>
                          ))
                        ) : (
                          <span className="no-evidence">
                            {own
                              ? "Skill score recorded; no linked evidence yet"
                              : "No evidence recorded yet"}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </section>
              <section className="detail-panel gaps-panel">
                <h3>
                  <Lightbulb size={15} />
                  Your next focus areas
                </h3>
                <p className="detail-hint">
                  Suggested by current skill signals and project records.
                </p>
                {getGaps(state, selectedCareer.name)
                  .slice(0, 4)
                  .map(gap => (
                    <div className="detail-gap" key={gap.name}>
                      <div>
                        <strong>{gap.name}</strong>
                        <Pill tone={gap.importance >= 90 ? "amber" : "gray"}>
                          {gap.score}% / {gap.target}%
                        </Pill>
                      </div>
                      <p>{gap.reason}</p>
                      <small>{gap.action}</small>
                    </div>
                  ))}
                {getGaps(state, selectedCareer.name).length === 0 && (
                  <div className="detail-all-clear">
                    <Check size={15} />
                    No current engine-flagged gaps. Keep documenting your work.
                  </div>
                )}
              </section>
            </div>
            <div className="detail-bottom-grid">
              <section className="detail-panel">
                <h3>
                  <GraduationCap size={15} />
                  Foundations to understand
                </h3>
                <ul>
                  {selectedCareer.foundations.map(item => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
              <section className="detail-panel">
                <h3>
                  <BarChart3 size={15} />
                  Responsibilities
                </h3>
                <ul>
                  {selectedCareer.responsibilities.map(item => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            </div>
            <div className="detail-bottom-grid">
              <section className="detail-panel">
                <h3>
                  <Sparkles size={15} />
                  Project ideas
                </h3>
                <ul className="project-ideas">
                  {selectedCareer.projects.map(item => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
              <section className="detail-panel">
                <h3>
                  <BriefcaseBusiness size={15} />
                  Entry opportunities
                </h3>
                <ul>
                  {selectedCareer.opportunities.map(item => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            </div>
            <div className="detail-actions">
              <span>
                {selectedCareer.name === state.profile.target ? (
                  <Pill tone="green">CURRENT TARGET</Pill>
                ) : (
                  <span className="switch-hint">
                    Considering a switch? Review what carries over first.
                  </span>
                )}
              </span>
              <div>
                <Btn
                  variant="secondary"
                  disabled={
                    !compareIds.includes(selectedCareer.id) &&
                    compareIds.length >= 3
                  }
                  onClick={() => {
                    toggleCompare(selectedCareer);
                    setCompareMode(true);
                  }}
                >
                  {compareIds.includes(selectedCareer.id)
                    ? "Remove comparison"
                    : compareIds.length >= 3
                      ? "Choose up to 3"
                      : "Add to compare"}
                  <GitCompareArrows size={14} />
                </Btn>
                {selectedCareer.name !== state.profile.target && (
                  <Btn onClick={() => requestTarget(selectedCareer)}>
                    Set as my target <ArrowRight size={15} />
                  </Btn>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={!!switchCareer}
        onClose={() => setSwitchCareer(null)}
        title={`Explore a move to ${switchCareer?.name ?? "this path"}`}
        description="A career target is a working hypothesis—not a commitment or guarantee."
        wide
      >
        {switchCareer && (
          <div className="switch-dialog">
            <div className="switch-callout">
              <Sparkles size={17} />
              <p>
                Changing your target only updates your profile focus. Your saved
                skills, projects, and evidence stay with you.
              </p>
            </div>
            <div className="switch-grid">
              <div className="switch-box">
                <h3>
                  <Check size={15} />
                  Transferable skills
                </h3>
                {(() => {
                  const transferable = currentCareer
                    ? currentCareer.skills.filter(
                        skill =>
                          switchCareer.skills.some(newSkill =>
                            matchesSkill(skill, newSkill)
                          ) && !!skillFor(state, skill)
                      )
                    : state.skills
                        .filter(skill =>
                          switchCareer.skills.some(name =>
                            matchesSkill(name, skill.name)
                          )
                        )
                        .map(skill => skill.name);
                  return transferable.length ? (
                    <div className="transfer-chips">
                      {transferable.map(skill => (
                        <span key={skill}>{skill}</span>
                      ))}
                    </div>
                  ) : (
                    <p className="switch-muted">
                      No recorded current skill directly overlaps this path yet.
                      Begin with a small experiment and grow evidence over time.
                    </p>
                  );
                })()}
              </div>
              <div className="switch-box">
                <h3>
                  <Lightbulb size={15} />
                  New focus areas
                </h3>
                <div className="switch-gap-list">
                  {getGaps(state, switchCareer.name)
                    .slice(0, 4)
                    .map(gap => (
                      <span key={gap.name}>
                        <i />
                        {gap.name}
                        <small>
                          {gap.score}% → {gap.target}%
                        </small>
                      </span>
                    ))}
                </div>
                {getGaps(state, switchCareer.name).length === 0 && (
                  <p className="switch-muted">
                    No current engine-flagged gaps for this path.
                  </p>
                )}
              </div>
            </div>
            <div className="switch-bridge">
              <div className="switch-bridge-head">
                <GraduationCap size={16} />
                <strong>Possible bridge projects</strong>
                <span>Ideas to test the work</span>
              </div>
              <div>
                {bridgeProjects(
                  getGaps(state, switchCareer.name),
                  switchCareer
                ).map(project => (
                  <span key={project}>{project}</span>
                ))}
              </div>
            </div>
            <div className="switch-estimate">
              <Clock3 size={17} />
              <span>
                <strong>Rough prep estimate</strong>
                <small>
                  For flagged gaps only. Actual effort depends on your starting
                  point, schedule, and the projects you choose.
                </small>
              </span>
              <b>
                {getGaps(state, switchCareer.name).length
                  ? `${estimateGapHours(getGaps(state, switchCareer.name))}–${estimateGapHours(getGaps(state, switchCareer.name)) + Math.max(4, Math.round(estimateGapHours(getGaps(state, switchCareer.name)) * 0.25))} hrs`
                  : "No current gap estimate"}
              </b>
            </div>
            <div className="switch-disclaimer">
              This is a planning aid based on your recorded signals—not a
              promise about employment, readiness, or how quickly you will
              learn.
            </div>
            <div className="modal-actions">
              <Btn variant="secondary" onClick={() => setSwitchCareer(null)}>
                Keep current target
              </Btn>
              <Btn onClick={confirmTarget}>
                Set {switchCareer.name} as target <ArrowRight size={15} />
              </Btn>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
