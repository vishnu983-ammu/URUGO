export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} width={size} height={size} viewBox="0 0 24 24" className={n <= Math.round(value) ? "fill-amber-400" : "fill-stone-300"}>
          <path d="m12 2 2.9 6.6L22 9.3l-5 4.7 1.4 7-6.4-3.6L5.6 21 7 14 2 9.3l7.1-.7z" />
        </svg>
      ))}
    </span>
  );
}

export function StarPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" onClick={() => onChange(n)} className="p-0.5" aria-label={`${n} stars`}>
          <svg width={28} height={28} viewBox="0 0 24 24" className={n <= value ? "fill-amber-400" : "fill-stone-300"}>
            <path d="m12 2 2.9 6.6L22 9.3l-5 4.7 1.4 7-6.4-3.6L5.6 21 7 14 2 9.3l7.1-.7z" />
          </svg>
        </button>
      ))}
    </div>
  );
}
