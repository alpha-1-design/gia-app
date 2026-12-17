import { useEffect, useState } from 'react';
import { REPO } from '../content';

type Block = { type: 'p'; text: string } | { type: 'ul'; items: string[] };
interface Section { id: string; title: string; blocks: Block[] }
interface DocsFile { version: string; updated: string; sections: Section[] }

export const Docs = () => {
  const [docs, setDocs] = useState<DocsFile | null>(null);
  const [failed, setFailed] = useState(false);
  const [activeId, setActiveId] = useState('start');

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}docs/gia-docs.json`, { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json() as Promise<DocsFile>;
      })
      .then(setDocs)
      .catch((e: unknown) => {
        if (!(e instanceof DOMException && e.name === 'AbortError')) setFailed(true);
      });
    return () => controller.abort();
  }, []);

  const section = docs?.sections.find((s) => s.id === activeId) ?? docs?.sections[0];

  return (
    <section className="band band--raised" id="docs" aria-labelledby="docs-title">
      <div className="wrap">
        <p className="eyebrow">Documentation</p>
        <h2 className="h2 h2--wide" id="docs-title">Read the manual</h2>

        {failed && (
          <p className="note">
            The docs could not be loaded here. You can read the same file in the{' '}
            <a href={`${REPO}/blob/main/public/docs/gia-docs.json`}>repository</a>.
          </p>
        )}

        {!docs && !failed && <p className="note">Loading the docs.</p>}

        {docs && section && (
          <div className="docs">
            <nav className="docs__nav" aria-label="Documentation sections">
              {docs.sections.map((s) => (
                <button
                  type="button"
                  key={s.id}
                  className={s.id === section.id ? 'is-active' : undefined}
                  aria-current={s.id === section.id ? 'true' : undefined}
                  onClick={() => setActiveId(s.id)}
                >
                  {s.title}
                </button>
              ))}
            </nav>
            <article className="docs__body">
              <h3 className="h3 h3--lg">{section.title}</h3>
              {section.blocks.map((b, i) =>
                b.type === 'p' ? (
                  <p key={i}>{b.text}</p>
                ) : (
                  <ul key={i} className="plain">
                    {b.items.map((it, j) => (
                      <li key={j}>{it}</li>
                    ))}
                  </ul>
                ),
              )}
              <p className="docs__stamp">Docs for version {docs.version}, updated {docs.updated}.</p>
            </article>
          </div>
        )}
      </div>
    </section>
  );
};
