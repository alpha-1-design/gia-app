import { COWORK_REPO, ISSUES_URL, RELEASES_URL, REPO } from '../content';

export const Footer = () => (
  <footer className="footer">
    <div className="wrap footer__grid">
      <div>
        <p className="footer__brand">
          <img src="./favicon.svg" alt="" width="22" height="22" />
          GIA
        </p>
        <p className="footer__small">Open source under the Apache License 2.0. Made by alpha1studio.</p>
      </div>
      <nav className="footer__links" aria-label="Project links">
        <a href={REPO}>GitHub</a>
        <a href={RELEASES_URL}>Releases</a>
        <a href={ISSUES_URL}>Report an issue</a>
        <a href={COWORK_REPO}>GIA Cowork</a>
      </nav>
    </div>
  </footer>
);
