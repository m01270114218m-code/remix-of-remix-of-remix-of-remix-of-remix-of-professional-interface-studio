export function renderErrorPage(): string {
  // Keep server-render failures inside a minimal Yaman Live-style recovery screen.
  // Never expose diagnostic stacks, route URLs, preview hosts, or browser-style links.
  return `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#101014" />
    <title>Yaman Live</title>
    <style>
      * { box-sizing: border-box; }
      html, body { min-height: 100%; margin: 0; }
      body {
        min-height: 100dvh;
        display: grid;
        place-items: center;
        padding: 24px;
        background: #101014;
        color: #fff;
        font: 15px/1.7 system-ui, -apple-system, sans-serif;
      }
      main {
        width: 100%;
        max-width: 380px;
        padding: 28px 22px;
        border: 1px solid rgba(255,255,255,.09);
        border-radius: 26px;
        background: #1b1b22;
        text-align: center;
        box-shadow: 0 18px 55px rgba(0,0,0,.35);
      }
      .symbol {
        width: 58px; height: 58px; margin: 0 auto 16px;
        display: grid; place-items: center; border-radius: 50%;
        background: rgba(239,68,68,.13); color: #f87171;
        font-size: 30px; font-weight: 800;
      }
      h1 { margin: 0; font-size: 20px; font-weight: 800; }
      p { margin: 9px 0 20px; color: #c5c5ce; }
      button {
        width: 100%; min-height: 46px; border: 0; border-radius: 999px;
        background: #d6ad58; color: #20190d; font: inherit;
        font-weight: 800; cursor: pointer;
      }
    </style>
  </head>
  <body>
    <main role="alert" aria-live="assertive">
      <div class="symbol" aria-hidden="true">!</div>
      <h1>اتصال الإنترنت منقطع</h1>
      <p>تحقق من اتصالك بالإنترنت ثم اضغط إعادة المحاولة.</p>
      <button type="button" onclick="window.location.reload()">إعادة المحاولة</button>
    </main>
  </body>
</html>`;
}
