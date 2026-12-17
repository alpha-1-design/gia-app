import { REPO } from '../content';

export const Privacy = () => (
  <section className="band" id="privacy" aria-labelledby="privacy-title">
    <div className="wrap">
      <p className="eyebrow">Privacy</p>
      <h2 className="h2 h2--wide" id="privacy-title">What stays on your phone, and what does not</h2>

      <div className="twocol">
        <div className="panel">
          <h3 className="h3">Stays on the phone</h3>
          <ul className="plain">
            <li>Your chats, memory and settings.</li>
            <li>Your API keys. GIA never sends them to a server of its own.</li>
            <li>Search indexes for your documents, built on the device.</li>
            <li>Files and the terminal workspace.</li>
          </ul>
        </div>
        <div className="panel panel--out">
          <h3 className="h3">Leaves only when you choose</h3>
          <ul className="plain">
            <li>Your prompts and attachments, sent to the provider you connected. Not with an on-device model.</li>
            <li>Web searches and pages GIA opens for you.</li>
            <li>Connectors and MCP servers you add, which talk to their own services.</li>
            <li>Update checks and downloads from GitHub.</li>
          </ul>
        </div>
      </div>

      <div className="facts">
        <p><strong>On-Device Mode</strong> blocks every tool that needs the network, so nothing leaves quietly.</p>
        <p><strong>Permissions</strong> for camera, location, contacts, calendar, SMS and notifications are asked the first time a tool needs one.</p>
        <p>
          <strong>One limit to know:</strong> the local store is not encrypted at rest. Use the fingerprint or face lock in Settings
          and your phone’s own screen lock.
        </p>
        <p>
          <strong>Check it yourself.</strong> The code is open, and the{' '}
          <a href={`${REPO}/blob/main/package.json`}>dependency list</a> has no analytics SDK.
        </p>
      </div>
    </div>
  </section>
);
