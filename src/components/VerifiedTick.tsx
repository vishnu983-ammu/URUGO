export function VerifiedTick() {
  return (
    <svg aria-label="Verified" role="img" viewBox="0 0 22 22" className="inline-block h-4 w-4 shrink-0">
      <path fill="#1D9BF0" d="M11 .8 13.2 2.4 16 1.9l1.2 2.6L20 5.6l-.8 2.8L21.2 10.6 19.2 12.8 20 15.6l-2.8 1.1L16 19.3l-2.8-.5L11 20.4 8.8 18.8 6 19.3 4.8 16.7 2 15.6l.8-2.8L.8 10.6 2.8 8.4 2 5.6l2.8-1.1L6 1.9l2.8.5L11 .8Z" />
      <path fill="#fff" d="M9.35 14.15 6.4 11.2l1.25-1.25 1.7 1.7 4.15-4.15 1.25 1.25-5.4 5.4Z" />
    </svg>
  );
}

export function BadgeToggle({ on, onChange }: { on: boolean; onChange: (next: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={on ? "Verified tick badge on" : "Verified tick badge off"}
      onClick={(event) => {
        event.stopPropagation();
        onChange(!on);
      }}
      className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700"
    >
      <span>Verified tick</span>
      <span className={`relative h-6 w-11 rounded-full ${on ? "bg-blue-600" : "bg-slate-300"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white ${on ? "left-5" : "left-0.5"}`} />
      </span>
      <span>{on ? "ON" : "OFF"}</span>
    </button>
  );
}
