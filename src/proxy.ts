import { NextResponse, userAgent, type NextRequest } from "next/server";

// Temporary mobile-only notice. Remove this file to restore the normal site.
const maintenancePage = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#110d10">
  <title>Технические работы | SASAVOT</title>
  <style>
    :root{color-scheme:dark;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
    *{box-sizing:border-box}
    body{margin:0;min-height:100vh;min-height:100svh;display:grid;place-items:center;padding:1.5rem;background:radial-gradient(ellipse at 50% 15%,#321622 0%,#110d10 60%);color:#fff7f9}
    main{width:min(100%,29rem);padding:clamp(1.25rem,7vw,2.1rem);border:1px solid #683847;border-top:3px solid #f17e9a;background:#1c1219;border-radius:1rem}
    .brand{margin:0 0 1.15rem;font-size:.81rem;font-weight:750;letter-spacing:.16em;color:#ffadc0}
    h1{margin:0;font-size:clamp(1.75rem,7vw,2.4rem);line-height:1.13;overflow-wrap:break-word}
    .message{margin:.85rem 0 0;font-size:1.0625rem;line-height:1.55;color:#ebd5de}
  </style>
</head>
<body>
  <main>
    <p class="brand">SASAVOT</p>
    <h1>Технические работы</h1>
    <p class="message">Скоро всё починим.</p>
  </main>
</body>
</html>`;

export function proxy(request: NextRequest) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return NextResponse.next();
  }

  const { device, ua } = userAgent(request);
  const isMobile =
    request.headers.get("sec-ch-ua-mobile") === "?1" ||
    device.type === "mobile" ||
    device.type === "tablet" ||
    /Android|iPhone|iPad|iPod|Windows Phone/i.test(ua);

  if (!isMobile) return NextResponse.next();

  return new NextResponse(request.method === "HEAD" ? null : maintenancePage, {
    status: 503,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store, max-age=0",
      "Vercel-CDN-Cache-Control": "no-store",
      Vary: "User-Agent, Sec-CH-UA-Mobile",
    },
  });
}

// Keep APIs and static assets available; apply only to page paths.
export const config = {
  matcher: ["/((?!api|_next|assets|.*\\.).*)"],
};
