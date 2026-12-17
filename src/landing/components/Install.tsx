import { useState } from 'react';
import { APK_URL, CERT_SHA256_FORMATTED, RELEASES_URL } from '../content';
import { APP_VERSION } from '../../config/version';

export const Install = () => {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(CERT_SHA256_FORMATTED);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="band band--install" id="download" aria-labelledby="download-title">
      <div className="wrap">
        <p className="eyebrow">Download</p>
        <h2 className="h2 h2--wide" id="download-title">Install GIA on Android</h2>

        <div className="install">
          <ol className="steps">
            <li>
              <h3 className="h3">Download the APK</h3>
              <p>About 42 MB. Needs Android 7 or newer.</p>
              <a className="btn btn--primary" href={APK_URL}>Download version {APP_VERSION}</a>
            </li>
            <li>
              <h3 className="h3">Open the file</h3>
              <p>
                GIA is installed from a file, not from an app store, so Android asks you to allow installs from your browser or file
                manager. Allow it for this install.
              </p>
            </li>
            <li>
              <h3 className="h3">Pick a model</h3>
              <p>
                Open GIA and connect a provider with your own key in Settings, or turn on On-Device Mode and download a small model.
              </p>
            </li>
          </ol>

          <div className="verify">
            <h3 className="h3">Check the file first</h3>
            <p>
              Every release is signed with the same certificate. After downloading, run{' '}
              <code>apksigner verify --print-certs app-release.apk</code> and compare the SHA-256 fingerprint.
            </p>
            <div className="fingerprint">
              <code aria-label={CERT_SHA256_FORMATTED}>
                {CERT_SHA256_FORMATTED.split(':').map((byte, i, all) => (
                  <span key={i}>{i < all.length - 1 ? `${byte}:` : byte}</span>
                ))}
              </code>
              <button type="button" className="copy" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
            </div>
            <p className="note">
              The same key signs every update, so a new version installs over your copy and keeps your data. GIA can check for
              updates and install them from inside the app.
            </p>
            <a className="textlink" href={RELEASES_URL}>All releases and notes</a>
          </div>
        </div>
      </div>
    </section>
  );
};
