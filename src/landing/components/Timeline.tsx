import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react';
import { PhoneMock } from './PhoneMock';
import { REPO, TIMELINE, TIMELINE_DOMAIN, lerpAurora } from '../content';

const LAST = TIMELINE.length - 1;
const TICKS = [0, 2, 4, 6, 8];

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const dwell = (index: number) => 1500 + (TIMELINE[index].to - TIMELINE[index].from) * 350;

export const Timeline = () => {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const touched = useRef(false);
  const started = useRef(false);

  useEffect(() => {
    if (!playing) return;
    const id = window.setTimeout(() => {
      if (step >= LAST) {
        setPlaying(false);
      } else {
        setStep(step + 1);
      }
    }, dwell(step));
    return () => window.clearTimeout(id);
  }, [playing, step]);

  useEffect(() => {
    const node = rootRef.current;
    if (!node || prefersReducedMotion() || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !started.current && !touched.current) {
          started.current = true;
          setStep(0);
          setPlaying(true);
          observer.disconnect();
        }
      },
      { threshold: 0.45 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const interact = useCallback(() => {
    touched.current = true;
    setPlaying(false);
  }, []);

  const select = (index: number) => {
    interact();
    setStep(index);
    if (window.matchMedia('(max-width: 959px)').matches) {
      phoneRef.current?.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    }
  };

  const go = (delta: number) => {
    interact();
    setStep((s) => Math.min(LAST, Math.max(0, s + delta)));
  };

  const togglePlay = () => {
    touched.current = true;
    if (playing) {
      setPlaying(false);
      return;
    }
    if (step >= LAST) setStep(0);
    setPlaying(true);
  };

  const active = TIMELINE[step];
  const playheadStyle = { '--p': active.from / TIMELINE_DOMAIN } as CSSProperties;
  const finished = step >= LAST && !playing;

  return (
    <section className="band band--timeline" id="how" ref={rootRef} aria-labelledby="how-title">
      <div className="wrap">
        <div className="timeline">
          <div className="timeline__head">
            <p className="eyebrow">How it works</p>
            <h2 className="h2" id="how-title">Follow one request from start to finish</h2>
            <p className="lede">
              Ask GIA to set a reminder and add a calendar event, and this is what happens, in order. Pick a step or press Play.
              The timings are illustrative. Real ones depend on your model and your connection.
            </p>
            <p className="sr-only" aria-live="polite">
              Step {step + 1} of {TIMELINE.length}: {active.title}. {active.text}
            </p>
          </div>

          <div className="timeline__phone" ref={phoneRef}>
            <PhoneMock step={step} />
            <div className="timeline__controls" role="group" aria-label="Timeline controls">
              <button type="button" className="ctl" onClick={() => go(-1)} disabled={step === 0} aria-label="Previous step">
                <ChevronLeft size={18} />
              </button>
              <button type="button" className="ctl ctl--play" onClick={togglePlay}>
                {playing ? <Pause size={16} /> : finished ? <RotateCcw size={16} /> : <Play size={16} />}
                <span>{playing ? 'Pause' : finished ? 'Replay' : 'Play'}</span>
              </button>
              <button type="button" className="ctl" onClick={() => go(1)} disabled={step === LAST} aria-label="Next step">
                <ChevronRight size={18} />
              </button>
              <span className="timeline__count">
                Step {step + 1} of {TIMELINE.length}
              </span>
            </div>
          </div>

          <div className="trace" style={playheadStyle}>
            <div className="trace__axis" aria-hidden="true">
              <span />
              <span className="trace__ticks">
                {TICKS.map((t) => (
                  <span key={t} style={{ left: `${(t / TIMELINE_DOMAIN) * 100}%` }}>{t}s</span>
                ))}
              </span>
            </div>

            <ol className="trace__list">
              {TIMELINE.map((s, i) => {
                const left = (s.from / TIMELINE_DOMAIN) * 100;
                const width = ((s.to - s.from) / TIMELINE_DOMAIN) * 100;
                const color = lerpAurora(i / LAST);
                const state = i === step ? ' is-active' : i < step ? ' is-past' : '';
                return (
                  <li key={s.id} className={`trace__row${state}`}>
                    <button
                      type="button"
                      className="trace__btn"
                      onClick={() => select(i)}
                      aria-current={i === step ? 'step' : undefined}
                    >
                      <span className="trace__label">
                        <span className="trace__index">{i + 1}</span>
                        <span className="trace__title">{s.title}</span>
                      </span>
                      <span className="trace__track">
                        <span
                          className="trace__bar"
                          style={{ left: `${left}%`, width: `${width}%`, background: color, color }}
                        />
                      </span>
                    </button>
                    <div className="trace__detail">
                      <div className="trace__detail-inner">
                        <p>{s.text}</p>
                        <a href={`${REPO}/blob/main/${s.file}`} target="_blank" rel="noreferrer">
                          {s.file}
                        </a>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
};
