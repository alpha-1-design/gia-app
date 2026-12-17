import { PROVIDERS } from '../content';

export const Models = () => (
  <section className="band band--raised" id="models" aria-labelledby="models-title">
    <div className="wrap">
      <div className="split">
        <div>
          <p className="eyebrow">Models</p>
          <h2 className="h2" id="models-title">Bring your own model, or run a small one on the phone</h2>
        </div>
        <div>
          <p className="lede">
            GIA does not sell you a model. Paste a key from any provider below, point it at Ollama or LM Studio on your own
            computer, or download a small model into the app and use it offline.
          </p>
          <p className="note">
            The on-device models (Qwen2.5, SmolLM2 and TinyLlama, up to 3B) are small. They suit simple jobs and private notes,
            not hard reasoning, and the first download needs a connection.
          </p>
        </div>
      </div>

      <ul className="wall" aria-label={`${PROVIDERS.length} supported providers`}>
        {PROVIDERS.map((p) => (
          <li key={p.label} className={p.local ? 'is-local' : undefined}>
            {p.name}
          </li>
        ))}
      </ul>
      <p className="legend">
        <span className="legend__swatch" aria-hidden="true" />
        Runs on hardware you own
      </p>
    </div>
  </section>
);
