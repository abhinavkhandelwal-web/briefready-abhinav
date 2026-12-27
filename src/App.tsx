import { useState } from "react";

type Status = "confirmed" | "unclear" | "missing";
type Item = { status: Status; category: string; text: string; quote: string; question: string; priority: number };

const SAMPLE =
  "Build a modern website quickly. It should have product pages and payment options.";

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

  function highlighted() {
    const at = active ? source.toLowerCase().indexOf(active.toLowerCase()) : -1;
    if (at < 0) return source;
    return (
      <>
        {source.slice(0, at)}
        <mark>{source.slice(at, at + active.length)}</mark>
        {source.slice(at + active.length)}
      </>
    );
  }

  return (
    <main>
      <h1>BriefReady</h1>
      <p>Paste a client's project request to see what is still unclear.</p>
      <p><small>Text is sent to Google's AI. Remove names and private details first.</small></p>
      <textarea aria-label="Project request" rows={6} maxLength={5000} value={request}
        onChange={(e) => setRequest(e.target.value)} placeholder="Paste the request here" />
      <button onClick={() => setRequest(SAMPLE)}>Try a sample</button>
      <button disabled={busy || !request.trim()} onClick={analyse}>
        {busy ? "Analysing..." : "Analyse"}
      </button>
      <p role="status">{message}</p>

      {items.length > 0 && (
        <>
          <h2>Original request</h2>
          <p className="source">{highlighted()}</p>

          {(["confirmed", "unclear", "missing"] as const).map((status) => (
            <section key={status} className={status}>
              <h2>{status[0].toUpperCase() + status.slice(1)}</h2>
              {items.map((item, n) =>
                item.status !== status ? null : (
                  <div className="item" key={n}>
                    <span>{item.text}</span>
                    {item.quote && (
                      <button onClick={() => setActive(item.quote)}>"{item.quote}"</button>
                    )}
                    <select aria-label="Label" value={item.status}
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
          <button onClick={rebuild}>Rebuild from labels</button>

          <h2>Brief and checklist</h2>
          <textarea aria-label="Brief" rows={14} value={brief} onChange={(e) => setBrief(e.target.value)} />
          <button onClick={() => copy(brief)}>Copy brief</button>

          <h2>Questions for the client</h2>
          <textarea aria-label="Questions" rows={10} value={questions} onChange={(e) => setQuestions(e.target.value)} />
          <button onClick={() => copy(questions)}>Copy questions</button>
        </>
      )}
    </main>
  );
}
