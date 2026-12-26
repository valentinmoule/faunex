import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Check, X, Loader2, Play, Pause, Star, Lightbulb, Camera, Compass, Timer, RotateCcw, Flame, Search, Scale, Ear, Swords, Target, Zap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/PageHeader';
import { foxCheerSprite, foxCompass, foxPhoto, foxPuzzledSprite } from '@/assets/mascot';
import { hapticError, hapticSuccess } from '@/lib/haptics';
import { answerLesson, finishLesson, learningStreaks, learningText, quizStars, type LearningAttempt, type LearningQuestion } from '@/lib/learning';
import { thumbUrl } from '@/lib/imageUrl';
import { learningZoom } from '@/lib/learningTimer';
import foxStill from '@/assets/learning/fox-photo-still.webp';
import LearningQuestionTimer from '@/components/LearningQuestionTimer';

const TYPE_ICONS = { boolean: Scale, visual: Search, zoom: Search, duel: Swords, intruder: Target, audio: Ear } as const;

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
  return <div className="quiz-sound mt-5">
    <audio ref={audio} src={src} preload="auto" onCanPlay={onReady} onError={() => { setFailed(true); onReady(); }} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
    <button type="button" disabled={failed || stopped} onClick={() => void toggle()} aria-label={t(playing ? 'learning.pause' : 'learning.play')} className="game-button flex h-16 w-16 shrink-0 items-center justify-center rounded-full">{playing ? <Pause className="h-6 w-6" /> : <Play className="ml-1 h-6 w-6" />}</button>
    <div className="min-w-0 flex-1"><div aria-hidden className="flex h-9 items-center gap-1">{Array.from({ length: 22 }, (_, i) => <span key={i} className={`learning-wave w-1.5 rounded-full bg-primary ${playing ? 'learning-wave-on' : ''}`} style={{ height: `${20 + ((i * 37) % 80)}%`, animationDelay: `${(i % 6) * 90}ms` }} />)}</div>
      <p className="mt-2 text-xs font-semibold text-muted-foreground">{t(failed ? 'learning.audioUnavailable' : 'learning.listen')}</p></div>
  </div>;
}

export default function LearningPlayer({ initial, onClose, onFinished, onRetry, preview = false, biome = 0 }: { initial: LearningAttempt; onClose: () => void; onFinished: () => void; onRetry: () => void; preview?: boolean; biome?: number }) {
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
  const [verdictHeight, setVerdictHeight] = useState(0);
  const verdict = useRef<HTMLDivElement>(null);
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
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const streaks = learningStreaks(attempt.answers, questions);
  const praiseList = t('learning.praise', { returnObjects: true });
  const praise = Array.isArray(praiseList) && praiseList.length ? praiseList as string[] : [t('learning.correct')];
  const playing = !intro && !attempt.finished && Boolean(question);
  const showVerdict = playing && checked;
  useLayoutEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [intro]);
  // The verdict is fixed at the bottom: reserve its height so the answers stay reachable above it.
  useLayoutEffect(() => {
    const panel = verdict.current;
    if (!showVerdict || !panel) { setVerdictHeight(0); return; }
    const measure = () => setVerdictHeight(panel.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [showVerdict, index]);
  useEffect(() => { if (verdictHeight) document.querySelector('.quiz-question [data-state="right"]')?.scrollIntoView?.({ block: 'nearest' }); }, [verdictHeight]);
  // Decode both reaction sprites up front so the mascot answers on the same frame as the verdict.
  useEffect(() => { for (const src of [foxCheerSprite, foxPuzzledSprite]) new Image().src = src; }, []);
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
      const next = preview ? { ...attempt, answers: [...attempt.answers, i] } : await answerLesson(attempt.id, index, i);
      setAttempt(next);
      if (next.answers[index] === next.lesson.questions[index]?.correct) hapticSuccess(); else hapticError();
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
  const TagIcon = question?.personal ? Camera : (question && TYPE_ICONS[question.type as keyof typeof TYPE_ICONS]) || Compass;

  return <main className="quiz-session" style={{ paddingBottom: verdictHeight + (verdictHeight ? 84 : 32) }}>
    <PageHeader sticky className="bg-background px-4 pb-3">
      <div className="mx-auto flex max-w-lg items-center gap-3">
        <button type="button" onClick={back} aria-label={t('common.back')} className="quiz-close"><X className="h-6 w-6" /></button>
        {playing ? <>
          <div role="progressbar" aria-label={t('learning.question', { number: index + 1, total: questions.length })} aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={attempt.answers.length} className="quiz-progress"><span style={{ width: `${attempt.answers.length / questions.length * 100}%` }}><i key={attempt.answers.length} aria-hidden="true" /></span></div>
          <span key={streaks.current} className="quiz-streak font-display" data-on={streaks.current >= 2} aria-label={t('learning.combo', { count: streaks.current })}><Flame className="h-5 w-5" />{streaks.current}</span>
        </> : <span className="min-w-0 flex-1 truncate font-display text-sm font-semibold">{t(preview ? 'learning.preview' : isReview ? 'learning.review' : 'learning.title')}</span>}
      </div>
      {playing && question && <div className="mx-auto mt-3 max-w-lg pl-[52px]">
        <LearningQuestionTimer key={index} attempt={attempt.id} index={index} type={question.type} active={!checked && mediaReady} preview={preview} onExpire={() => void pick(-1)} />
      </div>}
    </PageHeader>
    <div className="mx-auto w-full max-w-lg flex-1 px-5 pb-2 pt-3">
      {intro ? <section className="quiz-intro">
        <div className={`quiz-cover learning-chapter learning-biome-${biome % 4}`}>
          <div aria-hidden="true" className="quiz-expedition-scene">
            <div className="quiz-cover-contours" />
            <div className="quiz-expedition-sun" />
            <div className="quiz-expedition-orbit"><span>N</span><Compass /></div>
            <div className="quiz-expedition-hill quiz-expedition-hill-back" />
            <div className="quiz-expedition-hill quiz-expedition-hill-front" />
            <svg className="quiz-expedition-trail" viewBox="0 0 360 280" fill="none"><path d="M170 280C310 238 74 220 180 175S282 108 244 80" /><circle cx="244" cy="80" r="5" /></svg>
            <div className="quiz-expedition-leaves" data-side="left"><i /><i /><i /></div>
            <div className="quiz-expedition-leaves" data-side="right"><i /><i /><i /></div>
            <div className="quiz-expedition-motes">{Array.from({ length: 6 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}</div>
            <img src={reducedMotion ? foxStill : personalImage ? foxPhoto : foxCompass} className="quiz-cover-fox" alt="" />
            <div className="quiz-expedition-stars"><Star /><Star /><Star /></div>
          </div>
          <div className="quiz-expedition-heading">
            <p className="quiz-cover-kicker">{text(attempt.lesson, 'chapter_title') || t('learning.fieldSession')}</p>
            <h1 className="font-display">{text(attempt.lesson, 'title')}</h1>
          </div>
        </div>
        <div className="quiz-expedition-brief"><p className="quiz-expedition-invitation"><Compass className="h-4 w-4" />{t('learning.expeditionInvite')}</p><p>{text(attempt.lesson, 'intro')}</p></div>
        <div className="quiz-expedition-meta"><span><Target className="h-4 w-4" />{t('learning.questionCount', { count: questions.length })}</span><span><Timer className="h-4 w-4" />{t('learning.timeBudget')}</span></div>
        {isReview && <p className="text-xs leading-relaxed text-muted-foreground">{t('learning.reviewIntro')}</p>}
        <div className="quiz-intro-launch"><Button className="game-button h-14 w-full text-base uppercase tracking-wide" onClick={() => { setIntro(false); window.scrollTo({ top: 0 }); }}>{t('learning.launchLesson')}</Button></div>
      </section> : attempt.finished && result ? <section className="quiz-result">
        {stars >= 2 && !reducedMotion && <div aria-hidden className="quiz-confetti">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}</div>}
        <div aria-hidden="true" className="quiz-result-fox"><span className="quiz-fox" data-mood={stars >= 2 ? 'cheer' : 'puzzled'} style={{ backgroundImage: `url(${stars >= 2 ? foxCheerSprite : foxPuzzledSprite})` }} /></div>
        <div className="mt-2 flex items-end justify-center gap-2" role="img" aria-label={`${stars}/3`}>{[0, 1, 2].map(i => <Star key={i} style={{ animationDelay: `${250 + i * 160}ms` }} className={`quiz-star ${i === 1 ? 'h-12 w-12' : 'h-9 w-9'} ${i < stars ? 'fill-[hsl(var(--amber))] text-[hsl(var(--amber-dark))]' : 'fill-[hsl(var(--learning-muted))] text-[hsl(var(--learning-muted-base))]'}`} />)}</div>
        <p className="mt-5 text-xs font-extrabold uppercase tracking-[.16em] text-primary">{t(isReview ? 'learning.revisionSuccess' : 'learning.sessionComplete')}</p>
        <h1 className="mt-2 font-display text-[28px] font-bold leading-tight">{t(`learning.rank${stars}`)}</h1>
        <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">{t(`learning.rankLine${stars}`)}</p>
        <div className="mt-6 grid grid-cols-3 gap-3">
          <div className="quiz-tile" data-tone="xp"><p>{t('learning.xpEarned')}</p><p className="font-display"><Zap className="h-4 w-4 fill-current" />+{result.reward}</p></div>
          <div className="quiz-tile" data-tone="accuracy"><p>{t('learning.accuracy')}</p><p className="font-display"><Target className="h-4 w-4" />{Math.round(result.score / Math.max(1, result.total) * 100)} %</p></div>
          <div className="quiz-tile" data-tone="streak"><p>{t('learning.bestStreak')}</p><p className="font-display"><Flame className="h-4 w-4 fill-current" />{streaks.best}</p></div>
        </div>
        <p className="mt-4 text-sm font-semibold text-muted-foreground">{t('learning.score', { score: result.score, total: result.total })}</p>
        <Button className="game-button mt-6 h-14 w-full text-base uppercase tracking-wide" onClick={onClose}>{t('learning.backPath')}</Button>
        <Button variant="ghost" className="mt-3 w-full font-bold" onClick={onRetry}><RotateCcw className="mr-2 h-4 w-4" />{t('learning.review')}</Button>
      </section> : question ? <section key={index} className="quiz-question" data-feedback={checked ? correct ? 'success' : 'error' : undefined}>
        <p className="quiz-tag" data-personal={Boolean(question.personal)}><TagIcon className="h-4 w-4" />{t(question.game ? `learning.game.${question.game}` : `learning.${question.type}`)}</p>
        <h2 className="mt-3 font-display text-[22px] font-bold leading-snug">{text(question, 'prompt')}</h2>
        {question.image && <figure className="quiz-photo mt-5">
          <div className="quiz-photo-stage" data-zoom={question.type === 'zoom' && !checked}><img aria-hidden="true" alt="" src={thumbUrl(question.image, 800, 80)} className="quiz-photo-backdrop" /><img src={thumbUrl(question.image, 800, 80)} alt={t('learning.questionPhoto')} style={question.type === 'zoom' && !checked ? { transform: `scale(${zoom.scale})`, transformOrigin: zoom.origin } as CSSProperties : undefined} className="quiz-question-image" /></div>
          {question.personal && <figcaption className="mt-3 flex items-center justify-between text-[11px] font-semibold text-muted-foreground"><span>{t('learning.yourPhoto')}</span>{question.observed_at && <span>{new Intl.DateTimeFormat(english ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Paris' }).format(new Date(question.observed_at))}</span>}</figcaption>}
        </figure>}
        {question.type === 'audio' && question.audio && <SoundPlayer key={question.audio + index} src={question.audio} stopped={checked || leaving} onReady={markReady} />}
        {pictures ? <div role="radiogroup" aria-label={text(question, 'prompt')} data-checked={checked} className="quiz-options mt-5 grid grid-cols-2 gap-3">{pictures.map((src, i) => <button key={i} type="button" role="radio" aria-checked={selected === i} aria-label={options[i]} disabled={checked || busy || !mediaReady} onClick={() => void pick(i)} data-state={state(i)} style={{ animationDelay: `${i * 50}ms` }} className="quiz-answer quiz-answer-photo">
          <span className="quiz-duel-stage"><img aria-hidden="true" src={thumbUrl(src, 800, 80)} alt="" className="quiz-photo-backdrop" /><img src={thumbUrl(src, 800, 80)} alt="" className="quiz-duel-image" /></span>
          <span className="block px-3 py-3 text-sm font-bold">{options[i]}</span>
          {state(i) === 'right' && <Check className="quiz-answer-mark bg-primary" />}
          {state(i) === 'wrong' && <X className="quiz-answer-mark bg-destructive" />}
        </button>)}</div> : <div role="radiogroup" aria-label={text(question, 'prompt')} data-checked={checked} className={`quiz-options mt-5 ${question.type === 'boolean' ? 'grid grid-cols-2 gap-3' : 'space-y-3'}`}>{options.map((option, i) => <button key={i} type="button" role="radio" aria-checked={selected === i} data-state={state(i)} disabled={checked || busy || !mediaReady} onClick={() => void pick(i)} style={{ animationDelay: `${i * 50}ms` }} className={`quiz-answer ${question.type === 'boolean' ? 'quiz-answer-bool' : ''}`}>
          <span className="quiz-answer-key" data-boolean={question.type === 'boolean'} aria-hidden="true">{state(i) === 'wrong' ? <X className="h-4 w-4" /> : state(i) === 'right' ? <Check className="h-4 w-4" /> : question.type === 'boolean' ? i === 0 ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" /> : String.fromCharCode(65 + i)}</span><span>{option}</span></button>)}</div>}
        {question.credit && <p className="mt-4 text-[10px] leading-relaxed text-muted-foreground">{question.credit}</p>}
        {busy && !checked && <Loader2 className="mx-auto mt-5 h-5 w-5 animate-spin text-primary" />}
      </section> : null}
      {error && <div role="alert" className="mt-5 text-sm text-destructive"><p>{error}</p><Button variant="ghost" className="mt-2" onClick={() => checked ? void next() : void pick(choice ?? -1)}>{t('learning.retry')}</Button></div>}
    </div>
    {showVerdict && question && createPortal(<>
      <div key={`flash-${index}`} aria-hidden="true" className="quiz-flash" data-correct={correct} />
      <div key={index} ref={verdict} role="status" className="quiz-verdict" data-correct={correct}>
        <div aria-hidden="true" className="quiz-verdict-mascot">
          <span className="quiz-fox" data-mood={correct ? 'cheer' : 'puzzled'} style={{ backgroundImage: `url(${correct ? foxCheerSprite : foxPuzzledSprite})` }} />
          <span className="quiz-verdict-icon">{correct ? <Check className="h-4 w-4" /> : timedOut ? <Timer className="h-4 w-4" /> : <X className="h-4 w-4" />}</span>
        </div>
        {correct && !reducedMotion && <span aria-hidden="true" className="quiz-burst">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ '--i': i, '--d': `${(i * 37) % 70}px` } as CSSProperties} />)}</span>}
        <div className="quiz-verdict-panel"><div className="mx-auto max-w-lg">
          <div className="quiz-verdict-head">
            <div className="min-w-0 flex-1">
              <p className="quiz-verdict-title font-display">{correct ? streaks.current >= 3 ? t('learning.milestone', { count: streaks.current }) : praise[index % praise.length] : t(timedOut ? 'learning.timeUp' : 'learning.incorrect')}</p>
              {!correct && question.correct !== undefined && <p className="mt-0.5 text-sm font-bold">{t('learning.answerWas', { answer: options[question.correct] })}</p>}
            </div>
            {correct && streaks.current >= 2 && <span className="quiz-combo font-display" aria-label={t('learning.combo', { count: streaks.current })}><Flame className="h-4 w-4" />×{streaks.current}</span>}
          </div>
          {text(question, 'explanation') && <p className="quiz-verdict-text"><Lightbulb className="mr-1 inline h-4 w-4 align-[-3px]" />{text(question, 'explanation')}</p>}
          <Button className={`quiz-verdict-cta game-button mt-4 h-14 w-full text-base uppercase tracking-wide ${correct ? '' : 'game-button-danger'}`} disabled={busy} onClick={() => void next()}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{t(index === questions.length - 1 ? 'learning.finish' : 'learning.next')}</Button>
        </div></div>
      </div>
    </>, document.body)}
    {leaving && createPortal(<div className="fixed inset-0 z-[1400] flex items-end bg-foreground/40" onClick={() => setLeaving(false)}>
      <div role="dialog" aria-modal="true" aria-label={t('learning.leaveSession')} className="w-full rounded-t-3xl bg-card px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-5" onClick={e => e.stopPropagation()}><div className="mx-auto max-w-lg">
        <div className="mx-auto mb-6 h-1 w-10 rounded-full bg-muted" /><h2 className="font-display text-xl font-semibold">{t('learning.leaveSession')}</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t('learning.leaveSessionNote')}</p>
        <Button className="game-button mt-6 h-12 w-full" onClick={() => setLeaving(false)}>{t('learning.next')}</Button>
        <Button variant="ghost" className="mt-3 w-full" onClick={onClose}>{t('learning.quit')}</Button>
      </div></div>
    </div>, document.body)}
  </main>;
}
