// Resolves the exact original artwork from the Zaffa level experience repository.
// No replacement icons, generated gradients, or alternate preview assets are used.
const ORIGINAL_LEVEL_ASSET_BASE = "https://raw.githubusercontent.com/m01270114218m-code/remix-of-zaffa-level-experience/main/src/assets/level/";

export function levelAsset(name: string): string {
  return new URL(encodeURIComponent(name), ORIGINAL_LEVEL_ASSET_BASE).toString();
}
