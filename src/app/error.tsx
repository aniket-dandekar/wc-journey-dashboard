"use client";
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="card mx-auto mt-10 max-w-lg p-6">
      <h2 className="text-[16px] font-semibold">Could not load the data</h2>
      <p className="mt-1 text-[13px] text-muted">The database did not answer in time or the connection settings are wrong. Try again, or pick a shorter date range.</p>
      {error.digest && <p className="mt-2 font-mono text-[11px] text-faint">ref {error.digest}</p>}
      <button onClick={reset} className="mt-4 rounded-lg bg-ink px-3 py-1.5 text-[13px] font-medium text-bg">Try again</button>
    </div>
  );
}
