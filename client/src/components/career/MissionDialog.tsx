import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, LoaderCircle, RefreshCw, Sparkles, Zap } from 'lucide-react';
import { useCareer } from '@/contexts/CareerContext';
import { trpc } from '@/lib/trpc';
import { getMissionFallback } from '@shared/simulationLearning';
import { Btn, Modal, Pill } from './UI';

type FeedbackResult = {
  good: string;
  improvement: string;
  source: 'ai' | 'fallback';
  retryable: boolean;
};
type MissionRecord = { id: string; answer: string; good: string; improvement: string; source: 'ai' | 'fallback' };

const todayMissionId = () => `mission-${new Date().toISOString().slice(0, 10)}`;
const MAX_ANSWER_LENGTH = 1600;
const FEEDBACK_TIMEOUT_MS = 23_000;

function localFallback(answer: string): FeedbackResult {
  return { ...getMissionFallback(answer), source: 'fallback', retryable: true };
}

export default function MissionDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, update, activity, mode } = useCareer();
  const mutation = trpc.career.missionFeedback.useMutation();
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState<FeedbackResult | null>(null);
  const [pending, setPending] = useState(false);
  const [requestError, setRequestError] = useState('');
  const requestToken = useRef(0);
  const missionId = todayMissionId();
  const trimmedAnswer = answer.trim();
  const canSubmit = trimmedAnswer.length >= 20 && trimmedAnswer.length <= MAX_ANSWER_LENGTH;

  useEffect(() => {
    if (!open) {
      requestToken.current += 1;
      setPending(false);
      return;
    }
    const saved = state.missionFeedback?.find(record => record.id === todayMissionId());
    setAnswer(saved?.answer ?? '');
    setFeedback(saved ? { good: saved.good, improvement: saved.improvement, source: saved.source, retryable: saved.source === 'fallback' } : null);
    setRequestError('');
  }, [open]);

  useEffect(() => () => { requestToken.current += 1; }, []);

  const saveFeedback = (submitted: string, result: FeedbackResult, isRetry: boolean, id: string) => {
    const record: MissionRecord = { id, answer: submitted, good: result.good, improvement: result.improvement, source: result.source };
    update(current => ({
      ...current,
      missionFeedback: [...(current.missionFeedback ?? []).filter(item => item.id !== id), record].slice(-30),
    }));
    setFeedback(result);
    if (!isRetry && !state.completed.includes(id)) {
      activity({ id, kind: 'mission', title: 'CSV data analysis mission reflection', skills: ['Python', 'Data Analysis'] });
    }
  };

  const requestFeedback = async (isRetry: boolean) => {
    if (pending || !canSubmit) return;
    const submitted = trimmedAnswer;
    const id = todayMissionId();
    const token = ++requestToken.current;
    setPending(true);
    setRequestError('');

    let timer: ReturnType<typeof setTimeout> | undefined;
    const timedFallback = new Promise<FeedbackResult>(resolve => {
      timer = setTimeout(() => resolve(localFallback(submitted)), FEEDBACK_TIMEOUT_MS);
    });
    try {
      const response = await Promise.race([mutation.mutateAsync({ answer: submitted, demo: mode === 'demo' }), timedFallback]);
      if (requestToken.current !== token) return;
      saveFeedback(submitted, response, isRetry, id);
    } catch {
      if (requestToken.current !== token) return;
      setRequestError('The feedback service could not be reached. Your note is still here; you can retry.');
      saveFeedback(submitted, localFallback(submitted), isRetry, id);
    } finally {
      if (timer) clearTimeout(timer);
      if (requestToken.current === token) setPending(false);
    }
  };

  const close = () => {
    requestToken.current += 1;
    setPending(false);
    onClose();
  };

  return <Modal open={open} onClose={close} title="Turn data into a story" description="TODAY'S MISSION · Python + Data Analysis · 30 minutes · +10 XP">
    <div className="mission-brief hackathon-mission">
      <p>Use a small CSV (for example, student scores). Load it with <code>pandas.read_csv()</code>, check missing values, and describe three patterns. Your submitted reflection is stored as activity-based evidence; it is not externally verified.</p>
      <pre>{'import pandas as pd\ndf = pd.read_csv("students.csv")\nprint(df.describe())\nprint(df.isna().sum())'}</pre>
      <label className="field">
        <span>Your three insights or learning notes</span>
        <textarea
          value={answer}
          onChange={event => setAnswer(event.target.value.slice(0, MAX_ANSWER_LENGTH))}
          placeholder="What did you discover? Note patterns, missing values, and one limitation."
          rows={4}
          minLength={20}
          maxLength={MAX_ANSWER_LENGTH}
          disabled={pending || !!feedback}
          aria-describedby="mission-answer-hint"
        />
      </label>
      <div id="mission-answer-hint" className="mission-answer-hint">
        <span>{feedback ? 'Your submitted reflection is saved for today.' : '20–1,600 characters · Your words stay attached to this activity.'}</span>
        <span>{trimmedAnswer.length}/{MAX_ANSWER_LENGTH}</span>
      </div>

      {pending && <div className="mission-feedback-loading" role="status" aria-live="polite"><LoaderCircle size={18}/><span>Reading your reflection and preparing feedback…</span></div>}
      {requestError && <p className="mission-request-error"><AlertCircle size={14}/>{requestError}</p>}
      {feedback && <section className="mission-feedback-result" aria-live="polite">
        <div className="mission-feedback-source"><Sparkles size={14}/><strong>{feedback.source === 'ai' ? 'AI reflection feedback' : 'Context-based feedback · not live AI'}</strong>{!feedback.retryable && <Pill tone="green">COMPLETE</Pill>}</div>
        <div className="mission-feedback-points"><div><span>What’s working</span><p>{feedback.good}</p></div><div><span>One next step</span><p>{feedback.improvement}</p></div></div>
        <p className="mission-feedback-disclaimer">Feedback responds to your submitted notes; it does not verify the work or certify a skill.</p>
      </section>}

      <div className="mission-dialog-actions">
        {!feedback ? <Btn disabled={!canSubmit || pending} onClick={() => { void requestFeedback(false); }}>
          {pending ? <><LoaderCircle size={16} className="mission-spinner"/>Getting feedback…</> : <>Get feedback <Sparkles size={15}/></>}
        </Btn> : <>
          {feedback.retryable && <Btn variant="secondary" disabled={pending} onClick={() => { void requestFeedback(true); }}>
            {pending ? <LoaderCircle size={15} className="mission-spinner"/> : <RefreshCw size={14}/>}Retry feedback
          </Btn>}
          <Btn onClick={close}><Check size={15}/>{state.completed.includes(missionId) ? 'Done · XP already counted' : 'Done · +10 XP'} <Zap size={14}/></Btn>
        </>}
      </div>
    </div>
  </Modal>;
}
