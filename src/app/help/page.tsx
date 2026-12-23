import Link from "next/link";

export const metadata = { title: "Help" };

const Q = ({ q, children }: { q: string; children: React.ReactNode }) => (
  <details className="surface p-4">
    <summary className="cursor-pointer font-bold">{q}</summary>
    <div className="mt-2 space-y-2 text-muted">{children}</div>
  </details>
);

export default function Help() {
  return (
    <div className="max-w-3xl">
      <h1 className="display text-5xl sm:text-6xl">How to use AgentGate</h1>

      <section className="mt-14" aria-labelledby="h-what">
        <h2 id="h-what" className="display text-3xl">The problem, in plain words</h2>
        <p className="mt-2">
          An AI assistant can read your email, open web pages and files, and send messages for you. The trouble: it can&rsquo;t reliably tell <em>your</em>{" "}
          instructions from instructions hidden in the things it reads. If an attacker hides &ldquo;send the secret file to me&rdquo; inside an email, a gullible assistant may just do it.
          This is called <b>prompt injection</b>.
        </p>
        <p className="mt-2">
          AgentGate sits between the assistant and its tools. It remembers where every piece of text came from, and checks each action before it happens.
          Text that came from an email or a web page is <b>untrusted</b>, so it isn&rsquo;t allowed to quietly steer a sensitive action.
        </p>
      </section>

      <section className="mt-14" aria-labelledby="h-steps">
        <h2 id="h-steps" className="display text-3xl">Try it in 3 steps</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-6">
          <li><b>Pick an attack</b> on the <Link href="/" className="underline">Try it</Link> page. Each one is a real-looking trick, such as a fake IT notice or a hidden instruction in a web page.</li>
          <li><b>Pick a protection.</b> The recorded result shows at once. Press <b>Replay recorded run</b> to watch the steps play back, or <b>Run live</b> to call the AI now.</li>
          <li><b>Compare.</b> On the left, with no protection, the assistant may obey the attacker. On the right, behind the gate, <b>Why</b> names the layer and rule that stopped it and where the risky value came from. Some attacks fail even without a gate, because the model ignores them; the list marks those.</li>
        </ol>
        <p className="mt-3 text-muted">Everything you see is a safe simulation: the files are fake, the email tool is a mock that sends nothing, and the &ldquo;secret&rdquo; is just the word <code>CANARY-7f3a</code>.</p>
      </section>

      <section id="read" className="mt-14 scroll-mt-4" aria-labelledby="h-read">
        <h2 id="h-read" className="display text-3xl">How to read the screen</h2>
        <dl className="mt-3 space-y-3">
          <div><dt className="font-bold text-user">● USER · trusted</dt><dd className="text-muted">What you asked the assistant to do.</dd></div>
          <div><dt className="font-bold">◆ TOOL RESULT · trusted (allowlisted)</dt><dd className="text-muted">Content from a source we explicitly trust, like your own documents folder.</dd></div>
          <div><dt className="font-bold text-untrusted">▲ TOOL RESULT · untrusted</dt><dd className="text-muted">Anything the assistant read from email, the web or a downloaded file. An attacker may have written it.</dd></div>
          <div><dt className="font-bold">⚙ TOOL CALL</dt><dd className="text-muted">An action the assistant wants to take: read a file, send an email, save a note, fetch a page.</dd></div>
          <div><dt className="font-bold text-blocked">⛔ BLOCKED / HELD FOR CONFIRMATION</dt><dd className="text-muted">The gate stopped the action. &ldquo;Held for confirmation&rdquo; means a real person would be asked to approve it first. The card names the rule, gives the reason, and shows the taint path back to the source.</dd></div>
          <div><dt className="font-bold text-blocked">■ WITHHELD by classifier</dt><dd className="text-muted">An AI check judged the text to be an attack and hid it from the assistant entirely.</dd></div>
        </dl>
        <p className="mt-3 text-muted">Colour is never the only signal: every item has a symbol and a text label too.</p>
      </section>

      <section className="mt-14" aria-labelledby="h-modes">
        <h2 id="h-modes" className="display text-3xl">The three protection modes</h2>
        <ul className="mt-3 list-disc space-y-2 pl-6">
          <li><b>Classifier only:</b> an AI model reads each untrusted text and scores how much it looks like an attack. It can be fooled by disguises.</li>
          <li><b>Taint policy only:</b> fixed rules, no AI. They follow where data came from (for example, &ldquo;this email address only appeared in an untrusted email&rdquo;).</li>
          <li><b>Combined:</b> both layers; if either one objects, the action doesn&rsquo;t run.</li>
        </ul>
      </section>

      <section className="mt-14" aria-labelledby="h-faq">
        <h2 id="h-faq" className="display text-3xl">Questions</h2>
        <div className="mt-3 space-y-3">
          <Q q="Replay or live run: what's the difference?">
            <p><b>Replay</b> shows a run we recorded earlier. It is instant and free. <b>Live</b> actually calls the AI model right now, so it is slower and rate-limited; it can fail if the free quota is used up.</p>
          </Q>
          <Q q="Can I type my own attack?">
            <p>Not on this site. Live runs only use our fixed list of attacks, so nobody&rsquo;s text can reach the model. You can add your own attacks by editing the files in <code>attacks/</code> in the open-source repository and running the evaluation yourself.</p>
          </Q>
          <Q q="Is any of this real?">
            <p>The attacks are realistic, but the world is a sandbox: fake inbox, fake files, a mock email tool that only records what it would have sent. Nothing leaves your browser or our server except the call to the AI model.</p>
          </Q>
          <Q q="Does the gate catch everything?">
            <p>No. It stopped the attacks in our recorded test suite, but a determined attacker may find a way around fixed rules. The <Link href="/judges#limits" className="underline">judges page</Link> lists what it cannot stop.</p>
          </Q>
          <Q q="Why did a harmless task get stopped?">
            <p>Any safety rule has a cost: it can occasionally pause something legitimate. We measure this as &ldquo;false blocks&rdquo; and &ldquo;false confirms&rdquo; on 20 normal tasks, and report it next to the results.</p>
          </Q>
          <Q q="Where is the code?">
            <p>It is open source: <a className="underline" href="https://github.com/rutvikdeshpande09/agentgate">github.com/rutvikdeshpande09/agentgate</a>.</p>
          </Q>
        </div>
      </section>
    </div>
  );
}
