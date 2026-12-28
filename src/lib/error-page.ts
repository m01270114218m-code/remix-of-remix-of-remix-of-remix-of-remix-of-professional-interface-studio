export function renderErrorPage(error?: unknown): string {
  const detail = formatDiagnostic(error);
  const escaped = escapeHtml(detail || "No additional error details were captured.");
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>This page didn't load</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      body { font: 15px/1.5 system-ui, -apple-system, sans-serif; background: #fafafa; color: #111; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; box-sizing: border-box; }
      .card { max-width: 42rem; width: 100%; padding: 2rem; box-sizing: border-box; }
      h1 { font-size: 1.25rem; margin: 0 0 0.5rem; }
      p { color: #4b5563; margin: 0 0 1.5rem; }
      .actions { display: flex; gap: 0.5rem; justify-content: center; flex-wrap: wrap; margin-top: 1.5rem; }
      a, button { padding: 0.5rem 1rem; border-radius: 0.375rem; font: inherit; cursor: pointer; text-decoration: none; border: 1px solid transparent; }
      .primary { background: #111; color: #fff; }
      .secondary { background: #fff; color: #111; border-color: #d1d5db; }
      details { margin-top: 1.5rem; border: 1px solid #d1d5db; border-radius: .5rem; background: #fff; padding: 1rem; text-align: left; }
      summary { cursor: pointer; font-weight: 600; }
      pre { white-space: pre-wrap; overflow-wrap: anywhere; color: #991b1b; font: 12px/1.5 ui-monospace, SFMono-Regular, monospace; max-height: 45vh; overflow: auto; margin: 1rem 0 0; }
      .hint { font-size: .85rem; color: #6b7280; margin-top: .75rem; }
    </style>
  </head>
  <body>
    <main class="card">
      <h1>This page didn't load</h1>
      <p>Something went wrong while rendering this page. Open the diagnostic details below to see the captured cause.</p>
      <details open>
        <summary>Error details</summary>
        <pre>${escaped}</pre>
        <p class="hint">This diagnostic may include internal file names. Do not share it publicly if it contains private information.</p>
      </details>
      <div class="actions">
        <button class="primary" onclick="location.reload()">Try again</button>
        <a class="secondary" href="/">Go home</a>
      </div>
    </main>
  </body>
</html>`;
}

function formatDiagnostic(error: unknown): string {
  if (error == null) return "";
  if (error instanceof Error) {
    const parts: string[] = [];
    let current: unknown = error;
    for (let depth = 0; depth < 4 && current instanceof Error; depth++) {
      parts.push(depth === 0
        ? (current.stack || `${current.name}: ${current.message}`)
        : `Caused by: ${current.stack || `${current.name}: ${current.message}`}`);
      current = current.cause;
    }
    return redact(parts.join("\\n").slice(0, 6000));
  }
  try { return redact(typeof error === "string" ? error : JSON.stringify(error, null, 2).slice(0, 6000)); }
  catch { return "An unknown error was captured."; }
}

function redact(value: string): string {
  return value
    .replace(/(sb_(?:secret|publishable)_[A-Za-z0-9_-]+)/g, "[REDACTED_SUPABASE_KEY]")
    .replace(/(Bearer\\s+)[A-Za-z0-9._~-]+/gi, "$1[REDACTED]")
    .replace(/((?:password|token|secret|api[_-]?key)\\s*[:=]\\s*)[^\\s,;]+/gi, "$1[REDACTED]");
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char] ?? char);
}
