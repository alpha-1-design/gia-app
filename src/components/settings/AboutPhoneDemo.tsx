import React, { useEffect, useState } from 'react';
import { ArrowUp, Brain, Check, FileText, Globe, MessageSquare, Pause, Play, Plus, Search, Sparkles } from 'lucide-react';

/**
 * issue #13: a scripted session inside the About phone frame instead of
 * one static picture. Four states loop: idle, prompt typed, live job timeline,
 * finished answer. The dots are buttons so the demo can be stepped by hand.
 */
const STEPS = [
  { label: 'Home', prompt: '', detail: '' },
  { label: 'Prompt', prompt: 'Plan my study week for next week', detail: '' },
  { label: 'Working', prompt: 'Plan my study week for next week', detail: 'working' },
  { label: 'Done', prompt: 'Plan my study week for next week', detail: 'done' },
] as const;

const AboutPhoneDemo: React.FC = () => {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(() =>
    typeof window === 'undefined' || !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setStep(value => (value + 1) % STEPS.length), 2800);
    return () => clearInterval(timer);
  }, [playing]);

  const current = STEPS[step];

  return (
    <div className="relative min-h-[382px] overflow-hidden rounded-[30px] px-3.5 pb-3 pt-3" style={{ background: 'radial-gradient(ellipse at 65% 2%, rgba(124,58,237,0.16), transparent 42%), linear-gradient(180deg, #11121c, #090a10 72%)' }}>
      <div className="absolute left-1/2 top-[7px] z-10 h-[17px] w-[68px] -translate-x-1/2 rounded-full border border-white/[0.04] bg-black" />
      <div className="flex h-5 items-center justify-between px-1 text-[8px] font-semibold text-zinc-200">
        <span>9:41</span>
        <div className="flex items-center gap-1 text-zinc-300">
          <span className="text-[7px]">●●●</span><span>⌁</span><span className="h-2 w-3 rounded-[2px] border border-zinc-400 p-[1px]"><span className="block h-full w-2/3 rounded-[1px] bg-emerald-300" /></span>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-b border-white/[0.07] pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-violet-300/20 bg-gradient-to-br from-violet-400/20 to-indigo-500/10">
            <Sparkles size={15} className="text-violet-200" />
          </div>
          <div>
            <p className="text-[11px] font-semibold tracking-wide text-zinc-100">GIA</p>
            <p className="text-[8px] text-zinc-500">Your AI workspace</p>
          </div>
        </div>
        <div aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-zinc-300">
          <Plus size={13} />
        </div>
      </div>

      <div className="pt-4" aria-live="polite" aria-label={`GIA demo: ${current.label}`}>
        {step === 0 ? (
          <>
            <p className="text-[8px] font-medium uppercase tracking-[0.18em] text-violet-300/80">Good morning</p>
            <p className="mt-1 text-[15px] font-semibold tracking-tight text-white">What&apos;s on your mind?</p>
            <p className="mt-1 text-[9px] leading-relaxed text-zinc-500">Think it through, make a plan, or get something done.</p>
            <div className="relative my-4 overflow-hidden rounded-2xl border border-violet-300/15 bg-gradient-to-br from-violet-500/[0.13] via-indigo-500/[0.07] to-cyan-400/[0.04] p-3">
              <div className="relative flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-violet-200/25 bg-[radial-gradient(circle_at_35%_30%,#c4b5fd,#8b5cf6_55%,#312e81)] shadow-[0_0_22px_rgba(139,92,246,0.38)]">
                  <Sparkles size={15} className="text-white" />
                </div>
                <div>
                  <p className="text-[9px] font-semibold text-violet-100">Here when you need me</p>
                  <p className="mt-0.5 text-[8px] leading-relaxed text-zinc-400">Voice, vision, and your tools—on your terms.</p>
                </div>
              </div>
              <div className="relative mt-3 grid grid-cols-3 gap-1.5">
                {['Voice', 'See', 'Chat'].map(label => (
                  <div key={label} className="flex items-center justify-center gap-1 rounded-lg border border-white/[0.07] bg-black/20 py-1.5 text-[8px] text-zinc-300">
                    {label === 'Voice' ? <MicIcon /> : label === 'See' ? <ScanIcon /> : <MessageSquare size={10} className="text-violet-300" />}{label}
                  </div>
                ))}
              </div>
            </div>
            <p className="mb-2 text-[8px] font-medium text-zinc-500">RECENT CONVERSATIONS</p>
            {['Plan my week', 'Study session'].map((title, i) => (
              <div key={title} className="mb-1.5 flex items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.025] px-2.5 py-2">
                <div className={`h-6 w-1 rounded-full ${i ? 'bg-cyan-300/60' : 'bg-violet-400/70'}`} />
                <p className="min-w-0 flex-1 truncate text-[9px] font-medium text-zinc-200">{title}</p>
                <span className="text-[11px] text-zinc-600">›</span>
              </div>
            ))}
          </>
        ) : (
          <>
            <p className="text-[8px] font-medium uppercase tracking-[0.18em] text-violet-300/80">Today</p>
            <div className="mt-2 flex justify-end">
              <p className="max-w-[88%] rounded-2xl rounded-tr-sm border border-violet-400/20 bg-violet-500/10 px-2.5 py-2 text-[9px] leading-relaxed text-zinc-100">
                {current.prompt}
                {step === 1 ? <span className="ml-0.5 inline-block h-2 w-[1px] animate-pulse bg-violet-200 align-middle" /> : null}
              </p>
            </div>

            {step >= 2 ? (
              <div className="mt-3 rounded-xl border border-white/[0.07] bg-black/20 p-2.5">
                {step === 2 ? (
                  <>
                    <p className="flex items-center gap-1.5 text-[9px] font-semibold text-violet-200"><Brain size={10} className="animate-pulse" /> Working 4s</p>
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[8px] text-zinc-400">
                      <span className="inline-flex items-center gap-1"><Search size={9} /> 3 queries</span>
                      <span className="inline-flex items-center gap-1"><Globe size={9} /> 2 pages</span>
                      <span className="inline-flex items-center gap-1"><FileText size={9} /> 1 file</span>
                    </div>
                    <p className="mt-2 text-[8px] text-zinc-600">Read your calendar and notes…</p>
                  </>
                ) : (
                  <>
                    <p className="flex items-center gap-1.5 text-[9px] font-semibold text-emerald-300"><Check size={10} /> Worked for 8s · 6 actions</p>
                    <p className="mt-2 text-[9px] leading-relaxed text-zinc-200">Here&apos;s your week, in three blocks:</p>
                    <ul className="mt-1.5 space-y-1 text-[8px] leading-relaxed text-zinc-400">
                      <li>• Mon–Wed — review notes after class</li>
                      <li>• Thu — practice questions, 45 min</li>
                      <li>• Fri — recap and plan next week</li>
                    </ul>
                  </>
                )}
              </div>
            ) : (
              <p className="mt-3 text-[8px] text-zinc-600">GIA is listening…</p>
            )}
          </>
        )}
      </div>

      <div className="absolute inset-x-3.5 bottom-3">
        <div className="flex items-center gap-2 rounded-2xl border border-white/[0.09] bg-[#171821] px-2.5 py-2 shadow-lg">
          <Plus size={12} className="text-zinc-500" />
          <span className="flex-1 truncate text-[9px] text-zinc-500">{current.prompt || 'Message GIA…'}</span>
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-500 text-white">
            <ArrowUp size={12} />
          </div>
        </div>
        <div className="mt-2 flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setPlaying(value => !value)}
            aria-label={playing ? 'Pause the GIA demo' : 'Play the GIA demo'}
            className="text-zinc-300 hover:text-white"
          >
            {playing ? <Pause size={10} /> : <Play size={10} />}
          </button>
          {STEPS.map((s, i) => (
            <button
              key={s.label}
              type="button"
              onClick={() => setStep(i)}
              aria-label={`Show demo step ${s.label}`}
              aria-current={i === step ? 'step' : undefined}
              className={`h-1 rounded-full transition-all ${i === step ? 'w-4 bg-violet-300' : 'w-1.5 bg-white/30 hover:bg-white/60'}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

function MicIcon() { return <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-violet-300"><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10a7 7 0 0 0 14 0M12 17v5" /></svg>; }
function ScanIcon() { return <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-violet-300"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" /></svg>; }

export default AboutPhoneDemo;
