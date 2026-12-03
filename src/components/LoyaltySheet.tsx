"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/LocaleProvider";

type History = { id: string; points: number; createdAt: string; note: string; shopCode: string };
type Shop = { id: string; name: string; shopCode: string };

export function LoyaltySheet({ onClose, onBalance }: { onClose: () => void; onBalance: (points: number) => void }) {
  const [points, setPoints] = useState(0);
  const [history, setHistory] = useState<History[]>([]);
  const [transfer, setTransfer] = useState(false);
  const [code, setCode] = useState("");
  const [amount, setAmount] = useState("");
  const [shop, setShop] = useState<Shop | null>(null);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);
  const { t } = useLocale();

  function load() {
    fetch("/api/loyalty", { cache: "no-store" }).then((res) => res.json()).then((data) => {
      setPoints(data.points ?? 0);
      setHistory(data.history ?? []);
      onBalance(data.points ?? 0);
    }).catch(() => setError("Could not load points"));
  }

  useEffect(() => { load(); }, []);

  async function lookup() {
    setError("");
    setOk("");
    setShop(null);
    const res = await fetch(`/api/loyalty/lookup?code=${encodeURIComponent(code.trim())}`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "No shop uses that code");
      return;
    }
    setShop(data.shop);
  }

  async function send() {
    if (!shop) return;
    setBusy(true);
    setError("");
    setOk("");
    const res = await fetch("/api/loyalty/transfer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shopCode: shop.shopCode, points: Number(amount) }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Transfer failed");
      return;
    }
    setOk(`Transferred to ${data.shopName}`);
    setAmount("");
    setShop(null);
    setCode("");
    load();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40" onClick={onClose}>
      <section className="max-h-[78%] w-full max-w-[430px] overflow-y-auto rounded-t-3xl bg-white px-4 pb-5 pt-3" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between">
          <p className="font-bold">{t("loyaltyTitle")}</p>
          <button type="button" onClick={onClose} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">{t("close")}</button>
        </div>
        <p className="mt-2 text-2xl font-black text-[#102a56]">★ {points} {t("pts")}</p>
        {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
        {ok ? <p className="mt-2 text-sm text-emerald-700">{ok}</p> : null}
        <button type="button" onClick={() => setTransfer((value) => !value)} className="mt-3 rounded-full bg-[#102a56] px-4 py-2 text-sm font-bold text-white">{t("transfer")}</button>
        {transfer ? (
          <div className="mt-3 rounded-2xl bg-slate-50 p-3">
            <label className="block text-xs font-semibold">{t("shopCode")}
              <input value={code} onChange={(event) => { setCode(event.target.value); setShop(null); }} placeholder="SHOP-001" className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" />
            </label>
            <button type="button" onClick={() => void lookup()} className="mt-2 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-[#102a56]">{t("lookUp")}</button>
            {shop ? <p className="mt-2 text-sm font-semibold">Transfer to {shop.name} · {shop.shopCode}</p> : null}
            <label className="mt-2 block text-xs font-semibold">{t("points")}
              <input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="numeric" placeholder="20" className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" />
            </label>
            <button type="button" disabled={!shop || busy} onClick={() => void send()} className="mt-3 w-full rounded-full bg-amber-300 py-2 text-sm font-bold text-slate-900 disabled:opacity-50">{t("confirmTransfer")}</button>
          </div>
        ) : null}
        <h2 className="mt-4 text-sm font-bold">{t("history")}</h2>
        {history.length === 0 ? <p className="mt-1 text-sm text-slate-500">{t("noPoints")}</p> : (
          <ul className="mt-2 space-y-2">
            {history.map((entry) => (
              <li key={entry.id} className="flex items-start justify-between gap-2 text-sm">
                <span>{entry.note}{entry.shopCode ? ` · ${entry.shopCode}` : ""}<span className="block text-[11px] text-slate-400">{entry.createdAt.slice(0, 16).replace("T", " ")}</span></span>
                <span className={`font-bold ${entry.points < 0 ? "text-red-700" : "text-emerald-700"}`}>{entry.points > 0 ? `+${entry.points}` : entry.points}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
