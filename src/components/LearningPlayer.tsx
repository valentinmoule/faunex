import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Check, X, ArrowLeft, Loader2, Play, Pause, Star, Lightbulb, ArrowRight, Camera, Compass, Timer, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/PageHeader';
import { foxCompass, foxPhoto } from '@/assets/mascot';
import { answerLesson, finishLesson, learningText, quizStars, type LearningAttempt, type LearningQuestion } from '@/lib/learning';
import { thumbUrl } from '@/lib/imageUrl';
import { learningZoom } from '@/lib/learningTimer';
import foxStill from '@/assets/learning/fox-photo-still.webp';
import LearningQuestionTimer from '@/components/LearningQuestionTimer';

function SoundPlayer({ src, stopped, onReady }: { src: string; stopped: boolean; onReady: () => void }) {
  const { t } = useTranslation();
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => () => { audio.current?.pause(); }, []);
  useEffect(() => { if (stopped) audio.current?.pause(); }, [stopped]);
  const toggle = async () => {
    const a = audio.current; if (!a) return;
    try { if (a.paused) await a.play(); else a.pause(); } catch { setFailed(true); onReady(); }
  };
  return <div className="academy-sound mt-5">
    <audio ref={audio} src={src} preload="auto" onCanPlay={onReady} onError={() => { setFailed(true); onReady(); }} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
    <button type="button" disabled={failed || stopped} onClick={() => void toggle()} aria-label={t(playing ? 'learning.pause' : 'learning.play')} className="game-button flex h-16 w-16 items-center justify-center rounded-full">{playing ? <Pause className="h-6 w-6" /> : <Play className="ml-1 h-6 w-6" />}</button>
    <div className="min-w-0 flex-1"><div aria-hidden className="flex h-9 items-center gap-1">{Array.from({ length: 22 }, (_, i) => <span key={i} className={`learning-wave w-1.5 rounded-full bg-primary ${playing ? 'learning-wave-on' : ''}`} style={{ height: `${20 + ((i * 37) % 80)}%`, animationDelay: `${(i % 6) * 90}ms` }} />)}</div>
      <p className="mt-2 text-xs text-muted-foreground">{t(failed ? 'learning.audioUnavailable' : 'learning.listen')}</p></div>
  </div>;
}

export default function LearningPlayer({ initial, onClose, onFinished, onRetry, preview = false }: { initial: LearningAttempt; onClose: () => void; onFinished: () => void; onRetry: () => void; preview?: boolean }) {
  const { t, i18n } = useTranslation();
  const english = i18n.language.startsWith('en');
  const [attempt, setAttempt] = useState(initial);
  const [intro, setIntro] = useState(initial.answers.length === 0 && !initial.finished);
  const [leaving, setLeaving] = useState(false);
  const [index, setIndex] = useState(Math.min(initial.answers.length, initial.lesson.questions.length - 1));
  const [choice, setChoice] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [readyIndex, setReadyIndex] = useState(-1);
  const [audioReadyIndex, setAudioReadyIndex] = useState(-1);
  const lock = useRef(false);
  const questions = attempt.lesson.questions;
  const question = questions[index] as LearningQuestion | undefined;
  const checked = index < attempt.answers.length;
  const selected = checked ? attempt.answers[index] : choice;
  const timedOut = checked && selected === -1;
  const correct = checked && selected === question?.correct;
  const options = english && question?.options_en.length ? question.options_en : question?.options ?? [];
  const text = (item: object, key: string) => learningText(item as Record<string, unknown>, key, english);
  const pictures = question && (question.type === 'duel' || question.type === 'intruder') && question.images?.length === options.length ? question.images : null;
  const result = attempt.result;
  const stars = result ? quizStars(result.score, result.total) : 0;
  const zoom = question?.type === 'zoom' && !question.subject_bbox ? { scale: 2, origin: '50% 50%' } : learningZoom(question?.subject_bbox);
  const isReview = Boolean(attempt.lesson.review);
  const isNotebook = Boolean(attempt.lesson.notebook);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  useLayoutEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [intro]);
  const markReady = () => setAudioReadyIndex(index);
  // Start timing only once media has decoded; never charge a slow photo download.
  useEffect(() => {
    if (intro || checked || attempt.finished) return;
    let stopped = false;
    const urls = pictures ?? (question?.image ? [question.image] : []);
    void Promise.all(urls.map(src => new Promise<void>(resolve => {
      const image = new Image(); image.onload = () => resolve(); image.onerror = () => resolve(); image.src = thumbUrl(src, 800, 80);
    }))).then(() => { if (!stopped) setReadyIndex(index); });
    return () => { stopped = true; };
  }, [intro, index, checked, attempt.finished, question]);
  const mediaReady = readyIndex === index && (question?.type !== 'audio' || audioReadyIndex === index);

  async function pick(i: number) {
    if (checked || lock.current) return;
    lock.current = true; setChoice(i); setBusy(true); setError('');
    try {
      if (preview) setAttempt(a => ({ ...a, answers: [...a.answers, i] }));
      else setAttempt(await answerLesson(attempt.id, index, i));
      navigator.vibrate?.(15);
    } catch { setError(t('learning.error')); setChoice(i); }
    finally { lock.current = false; setBusy(false); }
  }
  function advance() { setIndex(index + 1); setChoice(null); window.scrollTo({ top: 0 }); }
  async function next() {
    if (index < questions.length - 1) { advance(); return; }
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try {
      if (preview) {
        const score = attempt.answers.filter((answer, i) => answer === questions[i].correct).length;
        setAttempt(a => ({ ...a, finished: true, result: { score, total: questions.length, passed: true, reward: 0, balance_delta: 0 } }));
      } else { setAttempt(await finishLesson(attempt.id)); onFinished(); }
    } catch (e) { setError(String((e as { message?: string }).message).includes('DAILY_LIMIT') ? t('learning.quota') : t('learning.error')); }
    finally { lock.current = false; setBusy(false); }
  }
  const state = (i: number) => checked ? (question?.correct === i ? 'right' : selected === i ? 'wrong' : 'idle') : selected === i ? 'picked' : 'idle';
  const personalImage = questions.find(q => q.personal && q.image)?.image;
  const back = () => !attempt.finished && attempt.answers.length > 0 ? setLeaving(true) : onClose();

  return <main className={`academy-session min-h-[100dvh] ${checked && !attempt.finished ? 'pb-8' : 'pb-12'}`}>
    <PageHeader sticky className="border-b border-border/60 bg-background px-5 py-3"><div className="mx-auto flex max-w-lg items-center gap-3">
      <Button variant="ghost" size="icon" onClick={back} aria-label={t('common.back')}><ArrowLeft className="h-5 w-5" /></Button>
      <span className="min-w-0 flex-1 truncate font-display text-sm font-semibold">{t(preview ? 'learning.preview' : isNotebook ? 'learning.notebook.title' : isReview ? 'learning.review' : 'learning.title')}</span>
      {!intro && !attempt.finished && <span className="font-display text-sm font-semibold tabular-nums">{index + 1}<span className="text-muted-foreground"> / {questions.length}</span></span>}
    </div></PageHeader>
    <div className="mx-auto max-w-lg px-5 py-6">
      {intro ? <section className="academy-intro">
        <div className="academy-intro-cover">
          <div aria-hidden className="academy-contours" />
          <span className="academy-coordinate">FAUNEX · {t('learning.fieldSession')}</span>
          <div className="academy-intro-art" aria-hidden>
            <img src={reducedMotion ? foxStill : isNotebook || personalImage ? foxPhoto : foxCompass} className="academy-intro-fox" alt="" />
          </div>
          <div className="relative z-10"><p className="text-xs font-semibold uppercase tracking-[.18em] opacity-75">{text(attempt.lesson, 'chapter_title') || t(isNotebook ? 'learning.yourNotebook' : 'learning.fieldSession')}</p>
            <h1 className="mt-3 font-display text-3xl font-bold leading-tight">{text(attempt.lesson, 'title')}</h1></div>
        </div>
        <div className="mt-5"><p className="academy-intro-description text-sm leading-relaxed text-foreground/85">{text(attempt.lesson, 'intro')}</p>
          <div className="my-4 flex items-center gap-5 border-y border-border py-3 text-sm font-semibold"><span className="flex items-center gap-2"><Compass className="h-4 w-4 text-primary" />{t('learning.questionCount', { count: questions.length })}</span><span className="flex items-center gap-2"><Timer className="h-4 w-4 text-primary" />{t('learning.timeBudget')}</span></div>
          {(isReview || isNotebook) && <p className="text-xs leading-relaxed text-muted-foreground">{t(isNotebook ? 'learning.notebook.note' : 'learning.reviewIntro')}</p>}
          <Button className="game-button mt-4 h-14 w-full justify-between px-5 text-base" onClick={() => { setIntro(false); window.scrollTo({ top: 0 }); }}>{t(isNotebook ? 'learning.notebook.launch' : 'learning.launchLesson')}<ArrowRight className="h-5 w-5" /></Button>
        </div>
      </section> : attempt.finished && result ? <section className="academy-result">
        <div className="academy-result-seal"><Compass className="h-12 w-12" /></div>
        <p className="mt-6 text-xs font-semibold uppercase tracking-[.18em] text-primary">{t(isNotebook ? 'learning.notebook.complete' : isReview ? 'learning.revisionSuccess' : 'learning.sessionComplete')}</p>
        <h1 className="mt-3 font-display text-3xl font-bold">{t(`learning.rank${stars}`)}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t(`learning.rankLine${stars}`)}</p>
        <div className="mt-5 flex justify-center gap-2" aria-label={`${stars}/3`}>{[0, 1, 2].map(i => <Star key={i} className={`h-7 w-7 ${i < stars ? 'fill-[hsl(var(--amber))] text-[hsl(var(--amber-dark))]' : 'text-muted-foreground/30'}`} />)}</div>
        <div className={`my-8 grid divide-x divide-border border-y border-border py-5 ${isNotebook ? 'grid-cols-1' : 'grid-cols-2'}`}><div><p className="font-display text-3xl font-bold">{result.score}<span className="text-lg text-muted-foreground"> / {result.total}</span></p><p className="mt-1 text-xs text-muted-foreground">{t('learning.correctAnswers')}</p></div>{!isNotebook && <div><p className="font-display text-3xl font-bold text-primary">+{result.reward}</p><p className="mt-1 text-xs text-muted-foreground">{t('learning.xpEarned')}</p></div>}</div>
        <Button className="game-button h-14 w-full" onClick={onClose}>{t('learning.backPath')}</Button>
        <Button variant="ghost" className="mt-3 w-full" onClick={onRetry}><RotateCcw className="mr-2 h-4 w-4" />{t(isNotebook ? 'learning.notebook.replay' : 'learning.review')}</Button>
      </section> : question ? <section>
        <div className="academy-step-progress mb-5" aria-hidden>{questions.map((_, i) => <span key={i} data-state={i < index ? 'done' : i === index ? 'current' : 'next'} />)}</div>
        <LearningQuestionTimer key={index} attempt={attempt.id} index={index} type={question.type} active={!checked && mediaReady && !attempt.finished} preview={preview} onExpire={() => void pick(-1)} />
        <p className="mt-6 flex items-center gap-2 text-xs font-semibold uppercase tracking-[.12em] text-primary">{question.personal ? <Camera className="h-4 w-4" /> : <Compass className="h-4 w-4" />}{t(question.game ? `learning.game.${question.game}` : `learning.${question.type}`)}</p>
        <h2 className="mt-3 font-display text-[22px] font-semibold leading-snug">{text(question, 'prompt')}</h2>
        {question.image && <figure className="academy-photo mt-5">
          <div className="overflow-hidden rounded-2xl"><img src={thumbUrl(question.image, 800, 80)} alt={t('learning.questionPhoto')} style={question.type === 'zoom' && !checked ? { transform: `scale(${zoom.scale})`, transformOrigin: zoom.origin } as CSSProperties : undefined} className="academy-question-image" /></div>
          {question.personal && <figcaption className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground"><span>{t('learning.yourPhoto')}</span>{question.observed_at && <span>{new Intl.DateTimeFormat(english ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Paris' }).format(new Date(question.observed_at))}</span>}</figcaption>}
        </figure>}
        {question.type === 'audio' && question.audio && <SoundPlayer key={question.audio + index} src={question.audio} stopped={checked || leaving} onReady={markReady} />}
        {pictures ? <div role="radiogroup" aria-label={text(question, 'prompt')} className="mt-5 grid grid-cols-2 gap-3">{pictures.map((src, i) => <button key={i} type="button" role="radio" aria-checked={selected === i} aria-label={options[i]} disabled={checked || busy || !mediaReady} onClick={() => void pick(i)} data-state={state(i)} className="academy-choice-photo">
          <img src={thumbUrl(src, 800, 80)} alt="" className="aspect-[4/5] w-full object-cover" />
          <span className="block px-3 py-3 text-sm font-semibold">{options[i]}</span>
          {state(i) === 'right' && <Check className="absolute right-2 top-2 h-7 w-7 rounded-full bg-primary p-1 text-primary-foreground" />}
          {state(i) === 'wrong' && <X className="absolute right-2 top-2 h-7 w-7 rounded-full bg-destructive p-1 text-primary-foreground" />}
        </button>)}</div> : <div role="radiogroup" aria-label={text(question, 'prompt')} className={`mt-5 ${question.type === 'boolean' ? 'grid grid-cols-2 gap-3' : 'space-y-3'}`}>{options.map((option, i) => <button key={i} type="button" role="radio" aria-checked={selected === i} data-state={state(i)} disabled={checked || busy || !mediaReady} onClick={() => void pick(i)} className={`academy-answer ${question.type === 'boolean' ? 'justify-center' : ''}`}>
          {question.type !== 'boolean' && <span className="academy-answer-letter">{state(i) === 'wrong' ? <X className="h-4 w-4" /> : state(i) === 'right' ? <Check className="h-4 w-4" /> : String.fromCharCode(65 + i)}</span>}<span>{option}</span></button>)}</div>}
        {question.credit && <p className="mt-3 text-[10px] leading-relaxed text-muted-foreground">{question.credit}</p>}
        {busy && !checked && <Loader2 className="mx-auto mt-5 h-5 w-5 animate-spin text-primary" />}
        {checked && <div role="status" className="academy-feedback mt-6" data-correct={correct}>
          <p className={`flex items-center gap-2 font-display text-lg font-semibold ${correct ? 'text-primary' : 'text-destructive'}`}>{correct ? <Check className="h-5 w-5" /> : timedOut ? <Timer className="h-5 w-5" /> : <X className="h-5 w-5" />}{t(correct ? 'learning.correct' : timedOut ? 'learning.timeUp' : 'learning.incorrect')}</p>
          {!correct && question.correct !== undefined && <p className="mt-2 text-sm font-semibold">{t('learning.answerWas', { answer: options[question.correct] })}</p>}
          <p className="mt-3 text-sm leading-relaxed text-foreground/85"><Lightbulb className="mr-1 inline h-4 w-4 text-[hsl(var(--amber-dark))]" />{text(question, 'explanation')}</p>
          <Button className="game-button mt-5 h-12 w-full justify-between px-5" disabled={busy} onClick={() => void next()}>{t(index === questions.length - 1 ? 'learning.finish' : 'learning.next')}{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}</Button>
        </div>}
      </section> : null}
      {error && <div role="alert" className="mt-5 text-sm text-destructive"><p>{error}</p><Button variant="ghost" className="mt-2" onClick={() => checked ? void next() : void pick(choice ?? -1)}>{t('learning.retry')}</Button></div>}
    </div>
    {leaving && createPortal(<div className="fixed inset-0 z-[1400] flex items-end bg-foreground/40" onClick={() => setLeaving(false)}>
      <div role="dialog" aria-modal="true" aria-label={t(isNotebook ? 'learning.notebook.leave' : 'learning.leaveSession')} className="w-full rounded-t-3xl bg-card px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-5" onClick={e => e.stopPropagation()}><div className="mx-auto max-w-lg">
        <div className="mx-auto mb-6 h-1 w-10 rounded-full bg-muted" /><h2 className="font-display text-xl font-semibold">{t(isNotebook ? 'learning.notebook.leave' : 'learning.leaveSession')}</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t('learning.leaveSessionNote')}</p>
        <Button className="game-button mt-6 h-12 w-full" onClick={() => setLeaving(false)}>{t('learning.next')}</Button>
        <Button variant="ghost" className="mt-3 w-full" onClick={onClose}>{t('learning.quit')}</Button>
      </div></div>
    </div>, document.body)}
  </main>;
}
