"use client";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div style={{ boxSizing: "border-box", minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, background: "#e7eef8" }}>
      <div style={{ width: "min(100%, 390px)", background: "#fff", borderRadius: 24, padding: 24, textAlign: "center" }}>
        <p style={{ margin: 0, fontWeight: 700 }}>This screen could not be loaded.</p>
        <button type="button" onClick={() => reset()} style={{ marginTop: 12, border: 0, borderRadius: 999, background: "#102a56", color: "#fff", fontWeight: 700, padding: "8px 18px" }}>Retry</button>
      </div>
    </div>
  );
}
