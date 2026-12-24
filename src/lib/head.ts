/** Head tags for a simple screen: title, description and their share twins. */
export function screenHead(title: string, description: string) {
  const full = `${title} — غرف الصوت`;
  return {
    meta: [
      { title: full },
      { name: "description", content: description },
      { property: "og:title", content: full },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}
