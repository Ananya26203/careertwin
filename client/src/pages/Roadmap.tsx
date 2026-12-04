import { useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Clock3,
  ExternalLink,
  Flag,
  GraduationCap,
  Lightbulb,
  ListChecks,
  LockKeyhole,
  Rocket,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from "lucide-react";
import { useLocation } from "wouter";
import { useCareer } from "@/contexts/CareerContext";
import {
  Btn,
  Card,
  Modal,
  Pill,
  Progress,
  TaskCheck,
} from "@/components/career/UI";
import { getLevel, getRoadmap } from "@shared/careerEngine";
import type { RoadmapLevel } from "@shared/careerTypes";
import "./explore.css";

type RoadmapTask = RoadmapLevel["tasks"][number];
type Question = {
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
};

const assessments: Record<string, Question> = {
  "l1-assessment": {
    prompt:
      "After writing a small function, what is the most useful way to check it?",
    options: [
      "Test a normal input and a boundary case against expected results.",
      "Run it once with a random input and assume it is correct.",
      "Rename variables until the output looks plausible.",
      "Skip testing if the function is short.",
    ],
    answer: 0,
    explanation:
      "Testing representative and boundary inputs makes assumptions visible and catches common logic errors.",
  },
  "l3-assessment": {
    prompt:
      "A sample average is higher than last month. What makes your summary most responsible?",
    options: [
      "Report the average alone as proof of a lasting change.",
      "Share the sample size, variation or uncertainty, and what the data cannot establish.",
      "Remove unusual values until the result matches expectations.",
      "Claim the change applies to every person in the population.",
    ],
    answer: 1,
    explanation:
      "Context, uncertainty, and limitations help readers distinguish a signal from a conclusive claim.",
  },
  "l4-metrics": {
    prompt:
      "A churn model misses many customers who actually leave. Which review is most useful?",
    options: [
      "Use accuracy alone because it is a single clear number.",
      "Inspect recall, the decision threshold, and the cost of different errors.",
      "Remove customers the model classified incorrectly.",
      "Deploy now and review metrics later.",
    ],
    answer: 1,
    explanation:
      "Recall and threshold trade-offs reveal missed positives; the right choice depends on the costs of false alarms and missed cases.",
  },
  "l5-review": {
    prompt: "When presenting a project finding, what should you include?",
    options: [
      "Only the most impressive result.",
      "Your question, method, evidence, limitations, and a practical next step.",
      "A guarantee that the result will generalize to every setting.",
      "Code screenshots without explaining what they show.",
    ],
    answer: 1,
    explanation:
      "A clear account of method and limitations makes a result easier to review and use responsibly.",
  },
  "l6-interview": {
    prompt:
      "In a project walkthrough, which answer gives the clearest evidence?",
    options: [
      "Describe your role, one decision, what the evidence showed, and one limitation.",
      "List every tool you have heard of.",
      "Say the project succeeded because it ran once.",
      "Avoid mentioning trade-offs or unfinished parts.",
    ],
    answer: 0,
    explanation:
      "Specific decisions, evidence, and limits show what you did and how you reasoned about the result.",
  },
};

function questionFor(task: RoadmapTask): Question {
  return (
    assessments[task.id] ?? {
      prompt: `Which habit best supports “${task.title}”?`,
      options: [
        "Work through a small example, check the result, and record what you learned.",
        "Skip the details and rely on a tool to choose for you.",
        "Assume one result proves the method always works.",
        "Avoid documenting decisions so the result looks simpler.",
      ],
      answer: 0,
      explanation: `A checked example and a brief explanation create more useful learning evidence for ${task.skill}.`,
    }
  );
}

const prettyDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Recently"
    : date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

export default function Roadmap() {
  const { state, activity } = useCareer();
  const [, navigate] = useLocation();
  const roadmap = useMemo(() => getRoadmap(state), [state.profile.target]);
  const [activeTask, setActiveTask] = useState<{
    level: RoadmapLevel;
    task: RoadmapTask;
  } | null>(null);
  const [answer, setAnswer] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);
  const level = getLevel(state.xp);
  const allTasks = useMemo(
    () =>
      roadmap.flatMap(item => item.tasks.map(task => ({ level: item, task }))),
    [roadmap]
  );
  const completedCount = allTasks.filter(item =>
    state.completed.includes(item.task.id)
  ).length;
  const activeTaskCount = allTasks.filter(
    item => item.task.type !== "Project"
  ).length;
  const completedActionCount = allTasks.filter(
    item =>
      item.task.type !== "Project" && state.completed.includes(item.task.id)
  ).length;
  const remainingHours = allTasks.reduce(
    (sum, item) =>
      sum +
      (!state.completed.includes(item.task.id)
        ? item.level.hours / item.level.tasks.length
        : 0),
    0
  );
  const hoursPerDay = Math.max(0, state.profile.dailyHours || 0);
  const timeDays =
    hoursPerDay > 0 ? Math.ceil(remainingHours / hoursPerDay) : null;
  const currentQuestion =
    activeTask?.task.type === "Assessment"
      ? questionFor(activeTask.task)
      : null;
  const recent = [...state.history].slice(-3).reverse();
  const latestTask = allTasks.find(
    item => !state.completed.includes(item.task.id)
  );

  const openTask = (levelData: RoadmapLevel, task: RoadmapTask) => {
    if (task.type === "Project") {
      navigate(`/proof?task=${encodeURIComponent(task.id)}`);
      return;
    }
    if (state.completed.includes(task.id)) return;
    setAnswer(null);
    setActiveTask({ level: levelData, task });
  };
  const completeTask = () => {
    if (
      !activeTask ||
      activeTask.task.type === "Project" ||
      state.completed.includes(activeTask.task.id)
    )
      return;
    if (
      activeTask.task.type === "Assessment" &&
      (answer === null || answer !== questionFor(activeTask.task).answer)
    )
      return;
    activity({
      id: activeTask.task.id,
      kind: activeTask.task.type === "Assessment" ? "assessment" : "task",
      title: activeTask.task.title,
      skills: [activeTask.task.skill],
    });
    setActiveTask(null);
    setAnswer(null);
  };

  return (
    <div className="ct-roadmap animate-in">
      <div className="page-heading roadmap-heading">
        <div>
          <span className="eyebrow">
            <Flag size={13} /> BUILD · PROVE · GROW
          </span>
          <h1>Your next steps, mapped out.</h1>
          <p>
            A flexible path from foundations to portfolio. Each activity updates
            your CareerTwin once—projects are recorded separately as your own
            work.
          </p>
        </div>
        <div className="roadmap-focus">
          <span className="focus-emblem">
            <Target size={17} />
          </span>
          <span>
            <small>ROADMAP FOR</small>
            <strong>{state.profile.target || "Your next career path"}</strong>
          </span>
        </div>
      </div>

      <div className="roadmap-overview">
        <Card className="roadmap-xp-card">
          <div className="xp-head">
            <span className="xp-emblem">
              <Trophy size={21} />
            </span>
            <span>
              <small>CAREER QUEST · LEVEL {level.level}</small>
              <strong>{level.name}</strong>
            </span>
            <Pill tone="purple">
              <Zap size={12} />
              {state.xp} XP
            </Pill>
          </div>
          <div className="xp-progress-label">
            <span>
              {level.level >= 5
                ? "Highest current level reached"
                : "Progress to next level"}
            </span>
            <strong>
              {level.level >= 5
                ? `${state.xp} XP`
                : `${state.xp} / ${level.next} XP`}
            </strong>
          </div>
          <Progress value={level.progress} />
          <p className="xp-footnote">
            XP comes from unique learning activities and assessments; completed
            IDs cannot be farmed again.
          </p>
        </Card>
        <Card className="roadmap-time-card">
          <div className="time-icon">
            <Clock3 size={19} />
          </div>
          <div>
            <small>YOUR CURRENT PACE</small>
            <strong>
              {hoursPerDay
                ? `${hoursPerDay} ${hoursPerDay === 1 ? "hour" : "hours"} / day`
                : "Set your study time"}
            </strong>
            <p>
              {hoursPerDay
                ? `About ${timeDays} study ${timeDays === 1 ? "day" : "days"} across the remaining roadmap, at your current setting.`
                : "Add daily hours to your profile for a rough schedule estimate."}
            </p>
          </div>
          <span className="time-total">
            ~{Math.round(remainingHours)}
            <small>hours remaining</small>
          </span>
        </Card>
      </div>

      <div className="roadmap-summary-row">
        <div className="roadmap-summary">
          <span className="summary-icon">
            <ListChecks size={15} />
          </span>
          <span>
            <strong>
              {completedActionCount} of {activeTaskCount} learning steps
              completed
            </strong>
            <small>
              Tasks and assessments count here; projects need real evidence in
              My Proof.
            </small>
          </span>
        </div>
        <div className="roadmap-summary">
          <span className="summary-icon green">
            <Check size={15} />
          </span>
          <span>
            <strong>
              {Math.round(
                (completedActionCount / Math.max(1, activeTaskCount)) * 100
              )}
              % of tracked learning steps
            </strong>
            <small>
              Project ideas are not marked complete by a click or quiz.
            </small>
          </span>
        </div>
      </div>

      <div className="roadmap-main-layout">
        <section className="roadmap-levels">
          <div className="roadmap-section-heading">
            <div>
              <span className="eyebrow">
                <GraduationCap size={13} /> SIX LEVELS · ONE STEP AT A TIME
              </span>
              <h2>Your learning journey</h2>
            </div>
            <button onClick={() => setShowAll(!showAll)}>
              {showAll ? "Show next step" : "Show all levels"}
              {showAll ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          </div>
          {(showAll
            ? roadmap
            : roadmap.slice(
                0,
                Math.min(
                  6,
                  Math.max(
                    3,
                    roadmap.findIndex(item =>
                      item.tasks.some(
                        task => !state.completed.includes(task.id)
                      )
                    ) + 2 || 3
                  )
                )
              )
          ).map((item, index) => {
            const doneCount = item.tasks.filter(task =>
              state.completed.includes(task.id)
            ).length;
            const percent = Math.round((doneCount / item.tasks.length) * 100);
            const isCurrent = item.tasks.some(
              task =>
                task.type !== "Project" && !state.completed.includes(task.id)
            );
            const isFinished = percent === 100;
            const remainingLevelHours = Math.ceil(
              (item.hours * (item.tasks.length - doneCount)) / item.tasks.length
            );
            const levelDays = hoursPerDay
              ? Math.ceil(remainingLevelHours / hoursPerDay)
              : null;
            return (
              <article
                className={`roadmap-level ${isCurrent ? "current" : ""} ${isFinished ? "finished" : ""}`}
                key={item.id}
              >
                <div className="level-rail">
                  <span className="level-number">
                    {isFinished ? <Check size={15} /> : `0${index + 1}`}
                  </span>
                  <span className="level-line" />
                </div>
                <Card className="level-card">
                  <div className="level-card-head">
                    <div className="level-heading-copy">
                      <div className="level-kicker">
                        LEVEL {index + 1}{" "}
                        {isCurrent ? (
                          <Pill tone="green">IN PROGRESS</Pill>
                        ) : isFinished ? (
                          <Pill tone="green">COMPLETE</Pill>
                        ) : (
                          <Pill tone="gray">UP NEXT</Pill>
                        )}
                      </div>
                      <h3>{item.title}</h3>
                      <p>{item.subtitle}</p>
                    </div>
                    <div className="level-time">
                      <Clock3 size={14} />
                      <span>
                        {item.hours}h total
                        <small>
                          {remainingLevelHours}h left
                          {levelDays !== null ? ` · ~${levelDays} days` : ""}
                        </small>
                      </span>
                    </div>
                  </div>
                  <div className="level-skills">
                    {item.skills.map(skill => (
                      <span key={skill}>{skill}</span>
                    ))}
                  </div>
                  <div className="level-progress">
                    <span>
                      <small>
                        {doneCount} / {item.tasks.length} steps recorded
                      </small>
                      <strong>{percent}%</strong>
                    </span>
                    <Progress value={percent} />
                  </div>
                  <div className="roadmap-task-list">
                    {item.tasks.map(task => {
                      const done = state.completed.includes(task.id);
                      if (task.type === "Project")
                        return (
                          <button
                            className={`roadmap-project-task ${done ? "done" : ""}`}
                            key={task.id}
                            onClick={() => openTask(item, task)}
                            aria-label={`${done ? "View" : "Open My Proof for"} project task: ${task.title}`}
                          >
                            <span className="project-task-icon">
                              {done ? (
                                <Check size={14} />
                              ) : (
                                <Rocket size={14} />
                              )}
                            </span>
                            <span className="project-task-copy">
                              <strong>{task.title}</strong>
                              <small>
                                <Pill tone="purple">PROJECT</Pill>
                                <span>
                                  {task.skill} · Add genuine work in My Proof
                                </span>
                              </small>
                            </span>
                            <span className="proof-link">
                              {done ? "Proof recorded" : "Add in My Proof"}
                              <ExternalLink size={13} />
                            </span>
                          </button>
                        );
                      return done ? (
                        <button
                          className="task-check done roadmap-task-done"
                          key={task.id}
                          disabled
                          aria-label={`Completed: ${task.title}`}
                        >
                          <span className="check-box">
                            <Check size={13} />
                          </span>
                          <span>
                            {task.title}
                            <small>
                              {task.type} · {task.skill} · Recorded
                            </small>
                          </span>
                          <span className="task-xp-earned">
                            <Check size={12} />
                          </span>
                        </button>
                      ) : (
                        <TaskCheck
                          key={task.id}
                          done={false}
                          onClick={() => openTask(item, task)}
                        >
                          {task.title}
                          <small>
                            {task.type} · {task.skill} ·{" "}
                            {task.type === "Assessment"
                              ? "+25 XP · quiz"
                              : "+10 XP · task"}
                          </small>
                        </TaskCheck>
                      );
                    })}
                  </div>
                  {isCurrent && latestTask && (
                    <div className="level-next-step">
                      <Sparkles size={14} />
                      <span>
                        <strong>Suggested next step</strong>
                        <small>{latestTask.task.title}</small>
                      </span>
                      {latestTask.task.type === "Project" ? (
                        <button onClick={() => navigate("/proof")}>
                          Add proof <ArrowRight size={13} />
                        </button>
                      ) : (
                        <button
                          onClick={() =>
                            openTask(latestTask.level, latestTask.task)
                          }
                        >
                          Start <ArrowRight size={13} />
                        </button>
                      )}
                    </div>
                  )}
                </Card>
              </article>
            );
          })}
        </section>

        <aside className="roadmap-sidebar">
          <Card className="roadmap-side-card">
            <div className="side-card-heading">
              <span className="side-icon">
                <Sparkles size={16} />
              </span>
              <span>
                <small>SMALL STEPS, REAL SIGNALS</small>
                <strong>What updates your Twin</strong>
              </span>
            </div>
            <div className="reward-guide">
              <div>
                <span className="reward-icon task">
                  <BookOpen size={15} />
                </span>
                <span>
                  <strong>Learning task</strong>
                  <small>Unique in-app activity</small>
                </span>
                <b>+10 XP</b>
              </div>
              <div>
                <span className="reward-icon assessment">
                  <Target size={15} />
                </span>
                <span>
                  <strong>Assessment</strong>
                  <small>Answer the short quiz</small>
                </span>
                <b>+25 XP</b>
              </div>
              <div>
                <span className="reward-icon project">
                  <Rocket size={15} />
                </span>
                <span>
                  <strong>Project</strong>
                  <small>Add your own work in My Proof</small>
                </span>
                <b>+30 XP*</b>
              </div>
            </div>
            <p className="reward-note">
              *Project XP is earned when you record an actual project. This
              roadmap only links you to My Proof; it never invents proof or
              grants project XP by itself.
            </p>
          </Card>
          <Card className="roadmap-side-card level-ladder">
            <div className="side-card-heading">
              <span className="side-icon gold">
                <GraduationCap size={16} />
              </span>
              <span>
                <small>YOUR PROGRESSION</small>
                <strong>Level milestones</strong>
              </span>
            </div>
            {[
              { name: "Explorer", xp: 0 },
              { name: "Builder", xp: 100 },
              { name: "Problem Solver", xp: 250 },
              { name: "Specialist", xp: 500 },
              { name: "Career Ready", xp: 800 },
            ].map(item => {
              const achieved = state.xp >= item.xp;
              const current = level.name === item.name;
              return (
                <div
                  className={`ladder-row ${achieved ? "achieved" : ""} ${current ? "now" : ""}`}
                  key={item.name}
                >
                  <span>
                    {achieved ? <Check size={12} /> : <LockKeyhole size={11} />}
                  </span>
                  <strong>{item.name}</strong>
                  <small>{item.xp} XP</small>
                  {current && <Pill tone="green">YOU</Pill>}
                </div>
              );
            })}
          </Card>
          <Card className="roadmap-side-card recent-card">
            <div className="side-card-heading">
              <span className="side-icon green">
                <Trophy size={16} />
              </span>
              <span>
                <small>PROGRESS, NOT PERFECTION</small>
                <strong>Recent achievements</strong>
              </span>
            </div>
            {recent.length ? (
              <div className="recent-achievement-list">
                {recent.map((item, index) => (
                  <div key={`${item.id}-${index}`}>
                    <span className="achievement-dot">
                      <Check size={11} />
                    </span>
                    <span>
                      <strong>
                        {item.reason.split(":")[0] || "CareerTwin updated"}
                      </strong>
                      <small>{prettyDate(item.date)} · Twin updated</small>
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="no-achievements">
                <Sparkles size={16} />
                <p>
                  Complete a task or assessment to start a record of your
                  progress here.
                </p>
              </div>
            )}
            <div className="achievement-stats">
              <span>
                <Zap size={13} />
                {state.xp} XP earned
              </span>
              <span>
                <Check size={13} />
                {completedActionCount} steps done
              </span>
            </div>
          </Card>
          <div className="roadmap-coach-note">
            <span>
              <Lightbulb size={15} />
            </span>
            <p>
              <strong>Good plans leave room to learn.</strong> Hours are broad
              estimates, not deadlines. Change your available daily time in your
              profile whenever life changes.
            </p>
          </div>
        </aside>
      </div>

      <p className="roadmap-disclaimer">
        <Flag size={13} />
        Roadmap hours are planning estimates from the supplied path data.
        CareerTwin scores are estimated indicators, not validated measures or
        employment probabilities.
      </p>

      <Modal
        open={!!activeTask}
        onClose={() => {
          setActiveTask(null);
          setAnswer(null);
        }}
        title={activeTask?.task.title ?? "Roadmap task"}
        description={
          activeTask
            ? `${activeTask.level.title} · ${activeTask.task.type} · ${activeTask.task.skill}`
            : undefined
        }
      >
        {activeTask && (
          <div className="task-detail-modal">
            {activeTask.task.type === "Assessment" && currentQuestion ? (
              <>
                <div className="assessment-banner">
                  <span>
                    <Target size={17} />
                  </span>
                  <div>
                    <strong>Show your reasoning</strong>
                    <small>
                      Choose the best answer. The assessment only completes when
                      you submit a correct response.
                    </small>
                  </div>
                  <Pill tone="amber">+25 XP</Pill>
                </div>
                <p className="assessment-prompt">{currentQuestion.prompt}</p>
                <div className="assessment-options">
                  {currentQuestion.options.map((option, index) => (
                    <button
                      key={option}
                      className={answer === index ? "selected" : ""}
                      onClick={() => setAnswer(index)}
                    >
                      <span>{String.fromCharCode(65 + index)}</span>
                      {option}
                    </button>
                  ))}
                </div>
                {answer !== null && answer !== currentQuestion.answer && (
                  <p className="assessment-feedback incorrect">
                    <Lightbulb size={14} />
                    Not quite. Review the question and try another response; no
                    XP is awarded yet.
                  </p>
                )}
                {answer === currentQuestion.answer && (
                  <p className="assessment-feedback correct">
                    <Check size={14} />
                    {currentQuestion.explanation}
                  </p>
                )}
                <div className="modal-actions">
                  <Btn
                    variant="secondary"
                    onClick={() => {
                      setActiveTask(null);
                      setAnswer(null);
                    }}
                  >
                    Come back later
                  </Btn>
                  <Btn
                    disabled={answer !== currentQuestion.answer}
                    onClick={completeTask}
                  >
                    {answer === currentQuestion.answer
                      ? "Submit assessment"
                      : "Choose the best answer"}
                    <Check size={15} />
                  </Btn>
                </div>
              </>
            ) : (
              <>
                <div className="task-modal-brief">
                  <span className="task-modal-icon">
                    <BookOpen size={18} />
                  </span>
                  <div>
                    <strong>A focused learning activity</strong>
                    <p>
                      Work through this step at your own pace. Marking it
                      complete adds activity-based evidence for{" "}
                      <b>{activeTask.task.skill}</b> and one-time +10 XP.
                    </p>
                  </div>
                </div>
                <div className="task-modal-guidance">
                  <span>
                    <Sparkles size={14} />
                    <strong>Suggested approach</strong>
                  </span>
                  <p>
                    Break the task into one small example, check your result,
                    and note one thing you would explain to someone else.
                  </p>
                </div>
                <p className="task-modal-safeguard">
                  Completion is recorded once for this roadmap task. It does not
                  claim an external certificate or verified expertise.
                </p>
                <div className="modal-actions">
                  <Btn variant="secondary" onClick={() => setActiveTask(null)}>
                    Not now
                  </Btn>
                  <Btn onClick={completeTask}>
                    Complete this task <Check size={15} />
                  </Btn>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
