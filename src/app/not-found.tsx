import Link from "next/link";
export default function NotFound() {
  return (
    <div className="card mx-auto mt-10 max-w-lg p-6">
      <h2 className="text-[16px] font-semibold">Not found</h2>
      <p className="mt-1 text-[13px] text-muted">No stored events for this session.</p>
      <Link href="/sessions" className="mt-4 inline-block text-[13px] text-accent hover:underline">Back to sessions</Link>
    </div>
  );
}
