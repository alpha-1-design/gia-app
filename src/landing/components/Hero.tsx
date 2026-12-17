import { PhoneMock } from './PhoneMock';
import { APK_URL, PROVIDERS, REPO } from '../content';
import { APP_VERSION } from '../../config/version';

const Orbit = () => (
  <svg className="hero__orbit" viewBox="0 0 560 560" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="orbit-line" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#22d3ee" />
        <stop offset="0.55" stopColor="#8b5cf6" />
        <stop offset="1" stopColor="#ec4899" />
      </linearGradient>
      <radialGradient id="orbit-glow">
        <stop offset="0" stopColor="#ffffff" stopOpacity="1" />
        <stop offset="0.35" stopColor="#8b5cf6" stopOpacity="0.55" />
        <stop offset="1" stopColor="#8b5cf6" stopOpacity="0" />
      </radialGradient>
    </defs>
    <g transform="rotate(-24 280 280)">
      <ellipse cx="280" cy="280" rx="268" ry="104" fill="none" stroke="url(#orbit-line)" strokeWidth="1.5" />
      <ellipse cx="280" cy="280" rx="222" ry="82" fill="none" stroke="url(#orbit-line)" strokeWidth="1" opacity="0.28" />
      <circle cx="528" cy="256" r="26" fill="url(#orbit-glow)" />
      <circle cx="528" cy="256" r="4.5" fill="#fff" />
    </g>
  </svg>
);

export const Hero = () => (
  <section className="hero" id="top" aria-labelledby="hero-title">
    <div className="wrap hero__grid">
      <div className="hero__copy">
        <p className="eyebrow">Private AI assistant for Android</p>
        <h1 className="h1" id="hero-title">An AI assistant that runs on your phone and shows its work.</h1>
        <p className="lede lede--lg">
          GIA sets alarms, reads your calendar, writes files and runs a Linux terminal, one visible step at a time. Use any of{' '}
          {PROVIDERS.length} model providers, or a small model that lives on the phone. There is no GIA server and no analytics.
        </p>
        <div className="hero__cta">
          <a className="btn btn--primary" href={APK_URL}>Download for Android</a>
          <a className="btn btn--ghost" href="#how">See how it works</a>
        </div>
        <p className="hero__meta">
          Version {APP_VERSION} for Android 7 and newer. Open source under Apache-2.0,{' '}
          <a href={REPO}>source on GitHub</a>.
        </p>
      </div>

      <div className="hero__visual">
        <Orbit />
        <PhoneMock step={3} />
      </div>
    </div>
  </section>
);
