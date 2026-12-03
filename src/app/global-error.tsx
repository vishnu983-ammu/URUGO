"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "sans-serif", background: "#f5f8fc" }}>
        <div style={{ maxWidth: 430, margin: "0 auto", padding: 24 }}>
          <div style={{ background: "#fff", borderRadius: 24, padding: 24, textAlign: "center" }}>
            <p style={{ fontWeight: 700 }}>This screen could not be loaded.</p>
            <button type="button" onClick={() => reset()} style={{ marginTop: 12, border: 0, borderRadius: 999, background: "#102a56", color: "#fff", fontWeight: 700, padding: "8px 18px" }}>Retry</button>
          </div>
        </div>
      </body>
    </html>
  );
}
