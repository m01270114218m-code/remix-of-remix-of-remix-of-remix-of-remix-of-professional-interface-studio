// Serve the complete original Zaffa level artwork through jsDelivr.
// This covers all four level families plus title, progress, effects and entry assets.
const ORIGINAL_LEVEL_ASSET_BASE =
  "https://cdn.jsdelivr.net/gh/m01270114218m-code/remix-of-zaffa-level-experience@main/src/assets/level/";

const RAW_GITHUB_FALLBACK_BASE =
  "https://raw.githubusercontent.com/m01270114218m-code/remix-of-zaffa-level-experience/main/src/assets/level/";

export function levelAsset(name: string): string {
  const safeName = encodeURIComponent(name);
  // Keep the resolver centralized so every level image uses the same reliable asset host.
  return new URL(safeName, ORIGINAL_LEVEL_ASSET_BASE).toString();
}

export function levelAssetFallback(name: string): string {
  return new URL(encodeURIComponent(name), RAW_GITHUB_FALLBACK_BASE).toString();
}
