"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MaterializedLiveQuerySubscription, RealtimeClient, SealedLiveQuery } from "@neon/realtime/client";

type Msg = { id: string; mine: boolean; name: string; text: string; blocked: boolean; at: string };
type LiveRow = { id: string; senderId: string; text: string; blocked: boolean; createdAt: Date | string };

const BLOCKED_TEXT = "Message blocked: contact details can't be shared.";

export function Chat({
  bookingId,
  me,
  names,
  isAdmin = false,
  labels,
  readOnly = false,
}: {
  bookingId: string;
  me: string;
  names: Record<string, string>;
  isAdmin?: boolean;
  labels: { send: string; note: string; quick?: string[] };
  readOnly?: boolean;
}) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [warning, setWarning] = useState("");
  const [sending, setSending] = useState(false);
  // "live" = updates arrive instantly over Neon Realtime. Otherwise the visible chat polls periodically.
  const [live, setLive] = useState(false);
  // Controls stay disabled until the page scripts are ready, so an early tap can never reload the page and lose a message.
  const [ready, setReady] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  // Kept in refs so a parent re-render can never tear down and reopen the live subscription.
  const meRef = useRef(me);
  const namesRef = useRef(names);
  meRef.current = me;
  namesRef.current = names;

  useEffect(() => {
    setReady(true);
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/bookings/${bookingId}/messages`, { cache: "no-store" });
      if (res.ok) setMessages((await res.json()).messages);
    } catch {
      /* offline: try again on the next poll */
    }
  }, [bookingId]);

  // Polling fallback: only while live updates are not running.
  useEffect(() => {
    if (live) return;
    let busy = false;
    const refresh = async () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try { await load(); } finally { busy = false; }
    };
    void refresh();
    const timer = setInterval(refresh, 15_000);
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [load, live]);

  // Live updates over Neon Realtime (when the server has it configured).
  useEffect(() => {
    let cancelled = false;
    let client: RealtimeClient | undefined;
    let subscription: MaterializedLiveQuerySubscription<LiveRow> | undefined;

    const fetchSealed = async (): Promise<{ sealed: SealedLiveQuery<LiveRow>; url: string } | null> => {
      const res = await fetch(`/api/bookings/${bookingId}/live`, { method: "POST", cache: "no-store" });
      if (!res.ok) return null;
      const body = await res.json();
      return body?.sealed && body?.url ? body : null; // { enabled: false } when live updates are off
    };

    (async () => {
      try {
        const first = await fetchSealed();
        if (!first || cancelled) return;
        const { createRealtimeClient } = await import("@neon/realtime/client");
        client = createRealtimeClient({ url: first.url });
        subscription = client.subscribe(first.sealed);
        let renewing = false;
        subscription.onChange((snapshot) => {
          if (cancelled) return;
          if (snapshot.status === "live" && snapshot.data) {
            setLive(true);
            setMessages(
              snapshot.data.map((row) => ({
                id: row.id,
                mine: row.senderId === meRef.current,
                name: namesRef.current[row.senderId] ?? "",
                text: row.blocked ? (isAdmin ? `[blocked] ${row.text}` : BLOCKED_TEXT) : row.text,
                blocked: row.blocked,
                at: new Date(row.createdAt).toISOString(),
              })),
            );
          } else if (snapshot.status === "stale" && !renewing) {
            // The sealed query expired: fetch a fresh one and renew.
            renewing = true;
            fetchSealed()
              .then((next) => (next ? subscription?.renew(next.sealed) : undefined))
              .catch(() => setLive(false))
              .finally(() => {
                renewing = false;
              });
          } else if (snapshot.status === "error" || snapshot.status === "closed") {
            setLive(false); // fall back to polling
          }
        });
      } catch {
        setLive(false);
      }
    })();

    return () => {
      cancelled = true;
      subscription?.unsubscribe();
      client?.close();
    };
  }, [bookingId, isAdmin]);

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
        if (!live) await load();
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="card" data-testid="chat" data-live={live ? "true" : "false"}>
      <p className="mb-2 text-sm muted">{labels.note}</p>
      <div className="mb-3 max-h-72 space-y-2 overflow-y-auto" aria-live="polite">
        {messages.map((m) => (
          <div key={m.id} className={`max-w-[85%] rounded-2xl px-3 py-2 ${m.mine ? "ml-auto bg-brand text-white" : "bg-soft"} ${m.blocked ? "italic opacity-70" : ""}`}>
            {!m.mine && <p className="text-xs font-bold">{m.name}</p>}
            <p className="whitespace-pre-wrap break-words">{m.text}</p>
          </div>
        ))}
        <div ref={bottom} />
      </div>
      {warning && <p role="alert" className="mb-2 rounded-xl bg-red-50 p-2 text-sm text-danger" data-testid="chat-warning">{warning}</p>}
      {!readOnly && (
        <div className="mb-2 flex flex-wrap gap-2" data-testid="quick-replies">
          {(labels.quick ?? ["I'm on my way", "Running 10 minutes late", "I'm at the place"]).map((q) => (
            <button key={q} type="button" className="rounded-full border border-line bg-white px-3 py-1.5 text-sm" onClick={() => setText(q)} data-analytics-event="chat_quick_reply">{q}</button>
          ))}
        </div>
      )}
      {!readOnly && (
        <form onSubmit={send} className="flex gap-2" data-analytics-form="message">
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} aria-label="Message" placeholder="Write a message…" disabled={!ready} />
          <button className="btn btn-primary" disabled={sending || !ready} data-analytics-event="chat_send">{labels.send}</button>
        </form>
      )}
    </div>
  );
}
