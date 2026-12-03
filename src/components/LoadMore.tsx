export function LoadMore({ show, busy = false, onClick }: { show: boolean; busy?: boolean; onClick: () => void }) {
  if (!show) return null;
  return (
    <button type="button" disabled={busy} onClick={onClick} className="mt-3 w-full rounded-full bg-white py-3 text-sm font-bold text-[#102a56] disabled:text-slate-400">
      {busy ? "Loading…" : "Load more"}
    </button>
  );
}
