// Bundle the exact original Zaffa level assets with Yaman so private-repository
// files are served from this app's own build instead of inaccessible public CDNs.
const urls = import.meta.glob<string>("../assets/level/*", {
  eager: true,
  query: "?url",
  import: "default",
});

const byName = new Map<string, string>();
for (const [path, url] of Object.entries(urls)) {
  const file = path.split("/").pop() ?? "";
  byName.set(file, url);
}

export function levelAssetOrNull(name: string): string | null {
  return byName.get(name) ?? null;
}

export function levelAsset(name: string): string {
  const url = levelAssetOrNull(name);
  if (!url) throw new Error(`Missing original Zaffa level asset: ${name}`);
  return url;
}

// Kept for existing image components; the local bundled asset is the only valid source.
export function levelAssetFallback(name: string): string {
  return levelAsset(name);
}
