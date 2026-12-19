"use client";

// A conversation: messages, quick replies and a send box. Poll less often to keep server usage low;
// refresh immediately when a person returns to the conversation.
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { trackProductEvent } from "@/components/ProductTelemetry";

type Msg = { id: string; senderId: string; text: string; createdAt: string };

export function Thread({ conversationId, meId, initial, quick, canSend, labels }: {
  conversationId: string;
  meId: string;
  initial: Msg[];
  quick: string[];
  canSend: boolean;
  labels: { placeholder: string; send: string; empty: string; privacy: string; banner: string; sendAnyway: string; edit: string; rulesFirst: string };
}) {
  const [messages, setMessages] = useState<Msg[]>(initial);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const lastAt = useRef(initial.at(-1)?.createdAt ?? "");

  const add = useCallback((more: Msg[]) => {
    if (!more.length) return;
    setMessages((m) => {
      const seen = new Set(m.map((x) => x.id));
      const next = [...m, ...more.filter((x) => !seen.has(x.id))];
      lastAt.current = next.at(-1)?.createdAt ?? lastAt.current;
      return next;
    });
  }, []);

  useEffect(() => {
    let busy = false;
    const tick = async () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try {
        const res = await fetch(`/api/conversations/${conversationId}${lastAt.current ? `?after=${encodeURIComponent(lastAt.current)}` : ""}`, { cache: "no-store" }).catch(() => null);
        if (res?.ok) add((await res.json()).messages);
      } finally {
        busy = false;
      }
    };
    void tick();
    const t = setInterval(tick, 60_000);
    const onVisible = () => { if (document.visibilityState === "visible") void tick(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onVisible); window.removeEventListener("focus", onVisible); };
  }, [conversationId, add]);

  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [messages.length]);

  async function send(body: string, confirm = false) {
    if (!canSend || !body.trim() || sending) return;
    setSending(true);
    setError(null);
    setWarning(null);
    const res = await fetch(`/api/conversations/${conversationId}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: body, confirm }),
    }).catch(() => null);
    setSending(false);
    if (!res) return setError("No connection. Please try again.");
    const data = await res.json();
    if (res.status === 409 && data.warning) {
      setText(body);
      return setWarning(data.warning);
    }
    if (!res.ok) return setError(data.error ?? "Could not send.");
    trackProductEvent("form_success", "message_form");
    add([data.message]);
    setText("");
  }

  const time = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Addis_Ababa", hour: "numeric", minute: "2-digit", day: "numeric", month: "short" }).format(new Date(iso));

  return (
    <div className="space-y-3" data-testid="thread">
      <p className="rounded-xl bg-brand-soft p-3 text-sm text-brand-dark" data-testid="chat-banner"><Icon name="shield" className="mr-1.5 inline -mt-0.5" />{labels.banner}</p>
      <ul className="space-y-2" data-testid="thread-messages">
        {messages.length === 0 && <li className="text-center text-sm text-muted">{labels.empty}</li>}
        {messages.map((m) => {
          const mine = m.senderId === meId;
          return (
            <li key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 ${mine ? "rounded-br-sm bg-brand text-white" : "rounded-bl-sm bg-soft text-ink"}`} data-testid={mine ? "msg-mine" : "msg-theirs"}>
                <p className="whitespace-pre-line">{m.text}</p>
                <p className={`mt-0.5 text-[10px] ${mine ? "text-white/75" : "text-muted"}`}>{time(m.createdAt)}</p>
              </div>
            </li>
          );
        })}
      </ul>
      <div ref={end} />
      {canSend && warning && (
        <div role="alertdialog" aria-label={warning} className="space-y-2 rounded-xl border-2 border-accent bg-accent-soft p-3 text-sm" data-testid="chat-warning">
          <p>{warning}</p>
          <div className="flex gap-2">
            <button type="button" className="btn btn-ghost !min-h-10" onClick={() => setWarning(null)} data-analytics-event="chat_edit_message">{labels.edit}</button>
            <button type="button" className="btn btn-secondary !min-h-10" onClick={() => send(text, true)} data-testid="send-anyway" data-analytics-event="chat_send_anyway">{labels.sendAnyway}</button>
          </div>
        </div>
      )}
      {canSend && error && <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm text-danger" data-testid="thread-error">{error}</p>}
      {canSend ? <>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4">
          {quick.map((q) => (
            <button key={q} type="button" onClick={() => send(q)} className="shrink-0 whitespace-nowrap rounded-full border border-line bg-white px-3 py-1.5 text-sm" data-analytics-event="chat_quick_reply">{q}</button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="flex items-end gap-2" data-analytics-form="message">
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={1000} placeholder={labels.placeholder} aria-label={labels.placeholder}
            className="!min-h-12 flex-1 resize-none !rounded-3xl"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(text); } }} />
          <button className="btn btn-primary !min-h-12" disabled={sending || !text.trim()} data-analytics-event="chat_send">{labels.send}</button>
        </form>
      </> : <p className="rounded-xl bg-soft p-3 text-sm text-muted" role="status">{labels.rulesFirst}</p>}
      <p className="text-xs text-muted">{labels.privacy}</p>
    </div>
  );
}
