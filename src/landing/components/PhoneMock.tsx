import { AlarmClock, ArrowUp, CalendarPlus, Menu, Mic } from 'lucide-react';

type CardState = 'proposed' | 'queued' | 'running' | 'done';

interface CardProps {
  kind: 'alarm' | 'calendar';
  title: string;
  summary: string;
  state: CardState;
  duration?: string;
  pressed?: boolean;
}

const STATE_LABEL: Record<CardState, string> = {
  proposed: 'Proposed',
  queued: 'Queued',
  running: 'Running',
  done: 'Done',
};

const ToolCard = ({ kind, title, summary, state, duration, pressed }: CardProps) => (
  <div className={`pm-card pm-card--${kind}`} data-state={state}>
    <div className="pm-card__head">
      <span className="pm-card__icon">
        {kind === 'alarm' ? <AlarmClock size={13} strokeWidth={2.2} /> : <CalendarPlus size={13} strokeWidth={2.2} />}
      </span>
      <div className="pm-card__text">
        <span className="pm-card__title">{title}</span>
        <span className="pm-card__summary">{summary}</span>
      </div>
      <span className={`pm-pill pm-pill--${state}`}>
        {STATE_LABEL[state]}
        {state === 'done' && duration ? <span className="pm-pill__time">{duration}</span> : null}
      </span>
    </div>
    {state === 'proposed' && (
      <div className="pm-card__actions">
        <span className={`pm-btn pm-btn--go${pressed ? ' is-pressed' : ''}`}>Execute</span>
        <span className="pm-btn pm-btn--no">Reject</span>
      </div>
    )}
  </div>
);

const USER_TEXT = 'Physics test on Friday. Remind me to revise at 6 every evening and add the test to my calendar.';
const PARTIAL = 'Sure. I will set a daily alarm for 18:00 and';
const FULL = 'Sure. I will set a daily alarm for 18:00 and add the test on Friday. Both need your OK first.';
const FINAL = 'Done. The alarm rings at 18:00 every day, and the physics test is on Friday in your calendar.';

export const PhoneMock = ({ step }: { step: number }) => {
  const showStatus = step === 1;
  const showThought = step >= 2;
  const streaming = step === 2;
  const showCards = step >= 3;

  const alarmState: CardState = step >= 5 ? 'done' : step === 4 ? 'queued' : 'proposed';
  const calendarState: CardState = step >= 6 ? 'done' : step === 5 ? 'running' : 'proposed';

  return (
    <div className="pm" aria-hidden="true">
      <div className="pm__bezel">
        <div className="pm__screen">
          <div className="pm__status">
            <span>16:30</span>
            <span className="pm__status-icons">
              <i className="pm__signal" />
              <i className="pm__battery" />
            </span>
          </div>

          <div className="pm__bar">
            <Menu size={16} strokeWidth={2} />
            <span className="pm__brand">
              <img src="./favicon.svg" alt="" width="16" height="16" />
              GIA
            </span>
            <span className="pm__orb" />
          </div>

          <div className="pm__feed">
            <div className="pm-msg pm-msg--user">{USER_TEXT}</div>

            {showStatus && (
              <div className="pm-status">
                <span className="pm-dots"><i /><i /><i /></span>
                Gathering context
              </div>
            )}

            {showThought && <div className="pm-thought">{streaming ? 'Thinking' : 'Thought for 1.4s'}</div>}

            {showThought && (
              <div className="pm-msg pm-msg--bot">
                {streaming ? PARTIAL : FULL}
                {streaming && <span className="pm-caret" />}
              </div>
            )}

            {showCards && (
              <div className="pm-cards">
                <ToolCard
                  kind="alarm"
                  title="Set alarm"
                  summary="Revise physics, daily 18:00"
                  state={alarmState}
                  duration="0.2s"
                />
                <ToolCard
                  kind="calendar"
                  title="Add event"
                  summary="Physics test, Friday"
                  state={calendarState}
                  duration="0.4s"
                  pressed={step === 4}
                />
              </div>
            )}

            {step >= 6 && <div className="pm-msg pm-msg--bot">{FINAL}</div>}
          </div>

          <div className="pm__input">
            <span className="pm__field">Message GIA</span>
            <span className="pm__mic"><Mic size={14} /></span>
            <span className="pm__send"><ArrowUp size={14} strokeWidth={2.6} /></span>
          </div>
        </div>
      </div>
    </div>
  );
};
