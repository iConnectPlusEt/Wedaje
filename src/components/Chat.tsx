"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Msg = { id: string; mine: boolean; name: string; text: string; blocked: boolean; at: string };

export function Chat({ bookingId, labels, readOnly = false }: { bookingId: string; labels: { send: string; note: string }; readOnly?: boolean }) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [warning, setWarning] = useState("");
  const [sending, setSending] = useState(false);
  // Controls stay disabled until the page scripts are ready, so an early tap can never reload the page and lose a message.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
  }, []);
  const bottom = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/bookings/${bookingId}/messages`, { cache: "no-store" });
      if (res.ok) setMessages((await res.json()).messages);
    } catch {
      /* offline: try again on the next poll */
    }
  }, [bookingId]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    // Block body on purpose: newer browsers return a Promise from scrollIntoView, and an effect must not return one.
    bottom.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setWarning("");
    try {
      const res = await fetch(`/api/bookings/${bookingId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: body }),
      });
      const data = await res.json();
      if (!res.ok) setWarning(data.error ?? "Message not sent.");
      else {
        if (data.blocked) setWarning(data.warning);
        else setText("");
        await load();
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="card" data-testid="chat">
      <p className="mb-2 text-sm muted">{labels.note}</p>
      <div className="mb-3 max-h-72 space-y-2 overflow-y-auto" aria-live="polite">
        {messages.map((m) => (
          <div key={m.id} className={`max-w-[85%] rounded-2xl px-3 py-2 ${m.mine ? "ml-auto bg-brand text-white" : "bg-stone-100"} ${m.blocked ? "italic opacity-70" : ""}`}>
            {!m.mine && <p className="text-xs font-bold">{m.name}</p>}
            <p className="whitespace-pre-wrap break-words">{m.text}</p>
          </div>
        ))}
        <div ref={bottom} />
      </div>
      {warning && <p role="alert" className="mb-2 rounded-xl bg-red-50 p-2 text-sm text-danger" data-testid="chat-warning">{warning}</p>}
      {!readOnly && (
        <form onSubmit={send} className="flex gap-2">
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} aria-label="Message" placeholder="Write a message…" disabled={!ready} />
          <button className="btn btn-primary" disabled={sending || !ready}>{labels.send}</button>
        </form>
      )}
    </div>
  );
}
