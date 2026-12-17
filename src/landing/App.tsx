import { Capabilities } from './components/Capabilities';
import { Desktop } from './components/Desktop';
import { Docs } from './components/Docs';
import { Questions } from './components/Questions';
import { Footer } from './components/Footer';
import { Hero } from './components/Hero';
import { Install } from './components/Install';
import { Models } from './components/Models';
import { Privacy } from './components/Privacy';
import { Timeline } from './components/Timeline';
import { APK_URL } from './content';

const NAV = [
  ['how', 'How it works'],
  ['what', 'What it does'],
  ['models', 'Models'],
  ['privacy', 'Privacy'],
  ['desktop', 'Desktop'],
  ['docs', 'Docs'],
  ['faq', 'FAQ'],
] as const;

export default function App() {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <nav className="nav" aria-label="Main">
        <div className="wrap nav__bar">
          <a className="nav__brand" href="#top">
            <img src="./favicon.svg" alt="" width="28" height="28" />
            GIA
          </a>
          <ul className="nav__links">
            {NAV.map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`}>{label}</a>
              </li>
            ))}
          </ul>
          <a className="btn btn--primary btn--small" href={APK_URL}>Download</a>
        </div>
      </nav>

      <main id="main">
        <Hero />
        <Timeline />
        <Capabilities />
        <Models />
        <Privacy />
        <Desktop />
        <Install />
        <Docs />
        <Questions />
      </main>

      <Footer />
    </>
  );
}
