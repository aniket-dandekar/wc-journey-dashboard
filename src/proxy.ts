import { NextResponse, type NextRequest } from "next/server";

/**
 * Simple password gate (HTTP Basic auth). Set DASHBOARD_USER and DASHBOARD_PASSWORD in Vercel.
 * Without them the dashboard refuses every request in production (fails closed).
 */
export function proxy(req: NextRequest) {
  const user = process.env.DASHBOARD_USER;
  const pass = process.env.DASHBOARD_PASSWORD;
  if (!user || !pass) {
    if (process.env.NODE_ENV !== "production") return NextResponse.next();
    return new NextResponse("Dashboard password is not configured.", { status: 503 });
  }
  const h = req.headers.get("authorization") ?? "";
  if (h.startsWith("Basic ")) {
    try {
      const [u, ...rest] = atob(h.slice(6)).split(":");
      if (safeEq(u, user) && safeEq(rest.join(":"), pass)) return NextResponse.next();
    } catch {}
  }
  return new NextResponse("Sign in required", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="Journey tracker", charset="UTF-8"' } });
}

function safeEq(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
