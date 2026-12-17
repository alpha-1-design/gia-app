const ITEMS = [
  {
    q: 'Do I need an API key?',
    a: 'Only to use a cloud model. You can download a small model into the app and use it with no key and no connection. Ollama and LM Studio on your own computer need no key either.',
  },
  {
    q: 'Can GIA do things without asking me?',
    a: 'Reading, like a web search or opening a file, runs by itself. Anything that changes something, like setting an alarm, writing a file or running a command, shows a card and waits for you to press Execute. Full autonomy in Settings removes that wait. It is off by default.',
  },
  {
    q: 'Where does my data go?',
    a: 'Chats, memory and keys stay on the phone. Your prompts go to the provider you connected, unless you use an on-device model. There is no GIA server and no analytics.',
  },
  {
    q: 'Does it work offline?',
    a: 'With On-Device Mode and a downloaded model, yes. That mode blocks every tool that needs the network, so nothing leaves the phone quietly.',
  },
  {
    q: 'What permissions does it ask for?',
    a: 'Camera, location, contacts, calendar, SMS, notifications and speech recognition, each one the first time a tool needs it. Settings shows every permission and its state.',
  },
  {
    q: 'Why does Android warn me when I install it?',
    a: 'Because the APK comes from a file, not an app store. Android asks you to allow the install. The signing fingerprint in the download section lets you check you have the genuine file.',
  },
  {
    q: 'Is GIA free?',
    a: 'GIA is open source under the Apache License 2.0 and costs nothing to install. Cloud providers bill you directly for their own usage, and you choose whether to use one.',
  },
];

export const Questions = () => (
  <section className="band" id="faq" aria-labelledby="faq-title">
    <div className="wrap wrap--narrow">
      <p className="eyebrow">Questions</p>
      <h2 className="h2" id="faq-title">Common questions</h2>
      <div className="faq">
        {ITEMS.map((it) => (
          <details key={it.q}>
            <summary>{it.q}</summary>
            <p>{it.a}</p>
          </details>
        ))}
      </div>
    </div>
  </section>
);
