import { MODULE_NAMES } from '../content';

const ROWS = [
  {
    title: 'Handle your day',
    text: 'Set alarms, create and change calendar events, and connect your email to search and read it. Drafting or sending a message counts as an action, so it waits for your Execute.',
  },
  {
    title: 'Work with files and the web',
    text: 'Read and write files in the app workspace, search the web and open a page to read it. Searching and reading run by themselves. Writing waits for you.',
  },
  {
    title: 'Run Linux on the phone',
    text: 'Install Alpine or Ubuntu inside the app with no root, then let GIA run commands in it while you watch the output. Build is a separate workspace for small apps and sites, with a live preview and GitHub cloning.',
  },
  {
    title: 'Study for exams',
    text: 'Exam makes WASSCE and BECE quizzes, walks through past questions with hints before answers, and tracks what you have mastered. Planner builds the schedule. Writer drafts and revises.',
  },
  {
    title: 'Remember things',
    text: 'GIA keeps facts, people and projects on the phone and lets old, unused ones fade. Add your own files and it searches them with embeddings computed on the device. Export your memory as JSON and restore it later.',
  },
  {
    title: 'Hand off bigger jobs',
    text: 'Create agents with their own instructions, tools and documents, and mention one with @Name. Give Autonomy a goal and it plans the steps and checks its own progress.',
  },
  {
    title: 'Talk to it',
    text: 'Tap Listen and speak, using Android’s on-device recognizer, or turn on the wake word, which runs on the phone and never sends audio anywhere.',
  },
];

export const Capabilities = () => (
  <section className="band" id="what" aria-labelledby="what-title">
    <div className="wrap">
      <p className="eyebrow">What it does</p>
      <h2 className="h2 h2--wide" id="what-title">What you can ask it to do</h2>

      <dl className="ledger">
        {ROWS.map((r) => (
          <div className="ledger__row" key={r.title}>
            <dt>{r.title}</dt>
            <dd>{r.text}</dd>
          </div>
        ))}
      </dl>

      <div className="modules-line">
        <span>Nine modules in one app</span>
        <ul className="chips" aria-label="Modules">
          {MODULE_NAMES.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      </div>
    </div>
  </section>
);
