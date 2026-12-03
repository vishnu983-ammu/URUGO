"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminChrome } from "@/components/AdminChrome";
import type { SupportMessage } from "@/lib/types";

type Thread = { partnerId: string; shopName: string; partnerName: string; lastText: string; lastAt: string; unread: number };

export default function AdminChatsPage() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [partnerId, setPartnerId] = useState("");
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");

  const load = useCallback((selected = partnerId) => {
    const query = selected ? `?partnerId=${encodeURIComponent(selected)}` : "";
    fetch(`/api/admin/support${query}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        setThreads(data.threads ?? []);
        if (selected) setMessages(data.messages ?? []);
      })
      .catch(() => setError("Could not load chats."));
  }, [partnerId]);

  useEffect(() => {
    load();
    const timer = window.setInterval(() => load(), 4000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!partnerId || !draft.trim()) return;
    const res = await fetch("/api/admin/support", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ partnerId, message: draft }),
    });
    if (!res.ok) {
      setError("Could not send the reply");
      return;
    }
    setDraft("");
    setError("");
    load(partnerId);
  }

  const selected = threads.find((thread) => thread.partnerId === partnerId);

  return (
    <AdminChrome>
      <h1 className="text-2xl font-bold">Partner Chats</h1>
      <p className="mt-1 text-sm text-slate-500">Messages from partners, newest first. Opening a chat marks their messages as read.</p>
      {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
      <div className="mt-4 grid gap-4 md:grid-cols-[280px_1fr]">
        <div className="grid max-h-[70dvh] content-start gap-2 overflow-y-auto">
          {threads.length === 0 ? <p className="text-sm text-slate-500">No partner messages yet.</p> : null}
          {threads.map((thread) => (
            <button key={thread.partnerId} type="button" onClick={() => { setPartnerId(thread.partnerId); load(thread.partnerId); }} className={`rounded-2xl bg-white p-3 text-left shadow-sm ${partnerId === thread.partnerId ? "ring-2 ring-blue-700" : ""}`}>
              <span className="flex items-center justify-between gap-2">
                <span className="font-bold">{thread.shopName}</span>
                {thread.unread > 0 ? <span className="grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">{thread.unread}</span> : null}
              </span>
              <span className="mt-1 block text-xs text-slate-500">{thread.partnerName}</span>
              <span className="mt-1 block truncate text-sm text-slate-600">{thread.lastText}</span>
            </button>
          ))}
        </div>
        <section className="flex min-h-[420px] flex-col rounded-2xl bg-white p-4 shadow-sm">
          {selected ? <p className="font-bold">{selected.shopName} · {selected.partnerName}</p> : <p className="text-sm text-slate-500">Choose a partner to read the conversation.</p>}
          <div className="mt-3 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
            {messages.map((message) => (
              <div key={message.id} className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${message.senderRole === "super_admin" ? "ml-auto bg-[#102a56] text-white" : "bg-slate-100"}`}>
                <p>{message.messageText}</p>
                <p className={`mt-1 text-[10px] ${message.senderRole === "super_admin" ? "text-blue-100" : "text-slate-400"}`}>{stamp(message.createdAt)}</p>
              </div>
            ))}
          </div>
          {partnerId ? (
            <form onSubmit={(event) => void send(event)} className="mt-3 flex gap-2">
              <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Reply to this partner" className="min-w-0 flex-1 rounded-full border px-3 py-2 text-sm" />
              <button className="rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white">Send</button>
            </form>
          ) : null}
        </section>
      </div>
    </AdminChrome>
  );
}

function stamp(value: string) {
  return new Date(value).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}
