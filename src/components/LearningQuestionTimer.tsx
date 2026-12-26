import { useEffect, useRef, useState } from 'react';
import { Timer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { startQuestionTimer } from '@/lib/learning';
import { questionSeconds, remainingQuestionMs } from '@/lib/learningTimer';

export default function LearningQuestionTimer({ attempt, index, type, active, preview, onExpire }: {
  attempt: string; index: number; type: string; active: boolean; preview: boolean; onExpire: () => void;
}) {
  const { t } = useTranslation();
  const duration = questionSeconds(type);
  const [remaining, setRemaining] = useState(duration * 1000);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const expire = useRef(onExpire); expire.current = onExpire;
  useEffect(() => {
    if (!active) return;
    let stopped = false; let interval: ReturnType<typeof setInterval> | undefined;
    setFailed(false);
    async function begin() {
      try {
        const clock = preview ? { remaining_ms: duration * 1000 } : await startQuestionTimer(attempt, index);
        if (stopped) return;
        const deadline = performance.now() + clock.remaining_ms;
        const tick = () => {
          const ms = remainingQuestionMs(deadline, performance.now()); setRemaining(ms);
          if (ms === 0) { clearInterval(interval); expire.current(); }
        };
        if (clock.remaining_ms > 0) interval = setInterval(tick, 100);
        tick();
      } catch { if (!stopped) setFailed(true); }
    }
    void begin();
    return () => { stopped = true; clearInterval(interval); };
  }, [attempt, index, active, preview, duration, retry]);
  const seconds = Math.ceil(remaining / 1000);
  return <div className="quiz-clock" data-level={seconds <= 5 ? 'urgent' : seconds <= 10 ? 'warn' : 'ok'} data-running={active} data-urgent={active && seconds <= 5}>
    <div className="quiz-clock-track"><div style={{ width: `${remaining / (duration * 1000) * 100}%` }} /></div>
    {failed ? <button type="button" onClick={() => setRetry(r => r + 1)} className="text-xs font-bold text-destructive underline">{t('learning.retry')}</button>
      : <span role="timer" aria-label={t('learning.timeRemaining')} className="quiz-clock-count font-display"><Timer className="h-4 w-4" />{seconds} s</span>}
  </div>;
}
