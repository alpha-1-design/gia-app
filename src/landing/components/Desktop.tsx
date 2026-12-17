import { COWORK_RELEASES_URL, COWORK_REPO } from '../content';

export const Desktop = () => (
  <section className="band band--raised" id="desktop" aria-labelledby="desktop-title">
    <div className="wrap">
      <div className="split">
        <div>
          <p className="eyebrow">Desktop</p>
          <h2 className="h2" id="desktop-title">There is a desktop companion too</h2>
        </div>
        <div>
          <p className="lede">
            GIA Cowork runs on Linux and Windows and is built with Tauri. Pair it with your phone over your local network and each
            device can use the other’s tools.
          </p>
          <p className="note">
            Linux builds are an AppImage, .deb and .rpm. Windows builds are an .exe installer and an .msi. Cowork is a separate
            project with its own releases.
          </p>
          <div className="row-actions">
            <a className="btn btn--primary" href={COWORK_RELEASES_URL}>Get GIA Cowork</a>
            <a className="btn btn--ghost" href={COWORK_REPO}>Source</a>
          </div>
        </div>
      </div>
    </div>
  </section>
);
