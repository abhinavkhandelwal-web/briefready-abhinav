import { useState } from "react";
import "./trail";

type Status = "confirmed" | "unclear" | "missing";
type Item = { status: Status; category: string; text: string; quote: string; question: string; priority: number };

const SAMPLE =
  "Hi! I need a modern website for my bakery with product pages and online payment. Need it ASAP, ideally next week, but next month is also fine.";

function makeBrief(items: Item[]) {
  const ok = items.filter((i) => i.status === "confirmed");
  const open = items.filter((i) => i.status !== "confirmed");
  const work = ok.filter((i) => i.category === "deliverable" || i.category === "feature");
  return [
    "PROJECT BRIEF (draft)",
    "",
    "Confirmed",
    ...ok.map((i) => `- ${i.text} (client wrote: "${i.quote}")`),
    "",
    "To be confirmed",
    ...open.map((i) => `- ${i.text}: To be confirmed`),
    "",
    "Deliverables checklist",
    ...(work.length ? work.map((i) => `[ ] ${i.text}`) : ["To be confirmed"]),
  ].join("\n");
}

function makeQuestions(items: Item[]) {
  return items
    .filter((i) => i.status !== "confirmed" && i.question)
    .sort((a, b) => a.priority - b.priority)
    .map((i, n) => `${n + 1}. ${i.question}`)
    .join("\n");
}

export default function App() {
  const [request, setRequest] = useState("");
  const [source, setSource] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [brief, setBrief] = useState("");
  const [questions, setQuestions] = useState("");
  const [active, setActive] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function analyse() {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSource(request.trim());
      setItems(data.items);
      setBrief(makeBrief(data.items));
      setQuestions(makeQuestions(data.items));
      setActive("");
    } catch (e) {
      setMessage(e instanceof Error && e.message ? e.message : "Something went wrong. Please retry.");
    } finally {
      setBusy(false);
    }
  }

  function relabel(index: number, status: Status) {
    const next = items.map((i, n) =>
      n === index ? { ...i, status, question: i.question || `Can you confirm: ${i.text}?` } : i,
    );
    setItems(next);
    setMessage("Label changed. Press Rebuild to update the brief and questions.");
  }

  function rebuild() {
    setBrief(makeBrief(items));
    setQuestions(makeQuestions(items));
    setMessage("Rebuilt.");
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Copied.");
    } catch {
      setMessage("Could not copy. Select the text and press Ctrl+C.");
    }
  }

  // Mark every quoted phrase in the client's message. Spaces and line breaks may differ.
  function highlighted() {
    const marks = items
      .filter((i) => i.quote)
      .map((i) => {
        const pattern = i.quote.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
        const hit = new RegExp(pattern, "i").exec(source);
        return hit && { from: hit.index, to: hit.index + hit[0].length, status: i.status, on: i.quote === active };
      })
      .filter((m) => !!m)
      .sort((a, b) => Number(b.on) - Number(a.on));
    const kept: typeof marks = [];
    for (const m of marks) if (!kept.some((k) => m.from < k.to && k.from < m.to)) kept.push(m);
    kept.sort((a, b) => a.from - b.from);
    let end = 0;
    const parts = kept.map((m, n) => {
      const before = source.slice(end, m.from);
      end = m.to;
      return (
        <span key={n}>
          {before}
          <mark className={`${m.status}${m.on ? " on" : ""}`}>{source.slice(m.from, m.to)}</mark>
        </span>
      );
    });
    return <>{parts}{source.slice(end)}</>;
  }

  const groups = [
    { status: "confirmed", title: "Confirmed", hint: "The client said it" },
    { status: "unclear", title: "Unclear", hint: "Needs a clearer answer" },
    { status: "missing", title: "Missing", hint: "Not mentioned yet" },
  ] as const;
  const count = (status: Status) => items.filter((i) => i.status === status).length;

  return (
    <main>
      <header>
        <strong className="brand">BriefReady</strong>
        <h1>Find what your client hasn’t told you</h1>
        <p>For freelancers and small teams. Turn a vague request into a clear brief and the questions to ask before you build.</p>
      </header>

      <div className={items.length ? "layout split" : "layout"}>
        <div className="input panel">
          <label htmlFor="request">Client’s message</label>
          <textarea id="request" rows={7} maxLength={5000} value={request}
            onChange={(e) => setRequest(e.target.value)} placeholder="Paste the request here" />
          <div className="row">
            <button className="primary" disabled={busy || !request.trim()} onClick={analyse}>
              {busy ? "Reading the request…" : "Analyse request"}
            </button>
            <button onClick={() => setRequest(SAMPLE)}>Try a sample</button>
          </div>
          <p className="note">Text is sent to Google’s AI. Remove names and private details first.</p>
          {busy && <div className="skeleton" aria-hidden="true"><i /><i /><i /></div>}
          <p role="status">{message}</p>

          {items.length > 0 && (
            <>
              <h2>Where it came from</h2>
              <p className="source">{highlighted()}</p>
              <p className="note">Click a quote in the results to find it here.</p>
            </>
          )}
        </div>

        {items.length > 0 && (
          <div className="results">
            <div className="summary">
              {groups.map((g) => (
                <a key={g.status} href={`#${g.status}`} className={g.status}>
                  <strong>{count(g.status)}</strong> {g.title.toLowerCase()}
                </a>
              ))}
            </div>

            {groups.map((g) => (
              <section key={g.status} id={g.status} className={g.status}>
                <h2>{g.title} <small>{g.hint}</small></h2>
                {count(g.status) === 0 && <p className="note">Nothing here.</p>}
                {items.map((item, n) =>
                  item.status !== g.status ? null : (
                    <div className="item" key={n}>
                      <div>
                        <p>{item.text}</p>
                        {item.quote && (
                          <button className="quote" onClick={() => setActive(item.quote)}>“{item.quote}”</button>
                        )}
                      </div>
                      <select aria-label={`Label for ${item.text}`} value={item.status}
                        onChange={(e) => relabel(n, e.target.value as Status)}>
                        <option value="confirmed" disabled={!item.quote}>Confirmed</option>
                        <option value="unclear">Unclear</option>
                        <option value="missing">Missing</option>
                      </select>
                    </div>
                  ),
                )}
              </section>
            ))}
            <button onClick={rebuild}>Rebuild brief from labels</button>

            <section className="panel">
              <h2>Brief and checklist</h2>
              <textarea aria-label="Brief" rows={14} value={brief} onChange={(e) => setBrief(e.target.value)} />
              <button onClick={() => copy(brief)}>Copy brief</button>
            </section>
            <section className="panel">
              <h2>Questions for the client</h2>
              <textarea aria-label="Questions" rows={10} value={questions} onChange={(e) => setQuestions(e.target.value)} />
              <button onClick={() => copy(questions)}>Copy questions</button>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
