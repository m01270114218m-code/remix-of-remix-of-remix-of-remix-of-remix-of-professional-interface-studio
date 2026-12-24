<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Data lives in Lovable Cloud tables (profiles, rooms, room_follows, moments, moment_likes, families, family_members, family_requests, cp_links and the wallet/store tables) guarded by row-level security; never keep user content in browser storage. Why: content must be shared between accounts.
- Sign-in is Google and Lovable through the managed broker at `/auth`, plus email and password there for test accounts (no sign-up form); the home screen stays public and prompts for sign-in only on write actions. Why: visitors browse before joining.
- Reads and writes go through `src/lib/rooms-data.ts` with TanStack Query in components, and auth state through `src/hooks/use-auth.ts` plus the single listener in `__root.tsx`. Why: one place for queries and one auth subscriber.
- The home screen's tab (شائع / مِلكِي / اللحظات) is the `tab` search param on `/`. Why: tabs are shareable and survive reload.
- Manager powers come from `public.user_roles` checked with `has_role()` inside the RLS policies; `useIsAdmin` only decides what the UI shows. Why: the client cannot be trusted to say who is a manager.
- Back arrows are `<Link>`s to the parent screen with `onClick={useGoBack()}` from `src/hooks/use-back.ts`. Why: they return to where the user came from and fall back to the parent when the screen was opened directly.
- Fixed price lists (`store_items`, `vip_levels`) mirror `src/lib/store-catalog.ts` and `src/lib/vip-catalog.ts`; update both together. Why: purchases are checked against the database rows.
