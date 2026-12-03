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
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Build in the phases listed in roadmap.md; each module is its own route under `src/routes/_authenticated/`. Why: the brief asks for modular phases.
- AI model calls go only through `@lovable.dev/ai-gateway` in server code (`src/routes/api/*`, `*.server.ts`); the browser never holds a key. Why: brief forbids exposing keys.
- Chat streams from `src/routes/api/chat.ts`, which verifies the bearer token itself and reads/writes as the user (RLS). History is loaded from the database, never trusted from the client. Why: a server route has no auth middleware.
- Prompt and memory-tag logic lives in `src/lib/aura-prompt.ts` (pure, tested in `src/test/aura-prompt.test.ts`). Memories are used only when `status = 'approved'` and `profiles.memory_enabled`. Why: memory must be user-approved.
- The app is dark-only; tokens live in `:root` of `src/styles.css` (no `.dark` block). Why: single visual direction.
- Chat UI is composed from `src/components/ai-elements/*`; do not hand-build replacements.
- Voice and video calls share one live session: `src/lib/live-relay.server.ts` (server relay, `/api/live`, dispatched in `src/server.ts` and by `live-vite-plugin.ts` in dev), `src/hooks/use-live-voice.ts` (transport, do not rebuild) and `src/hooks/use-aura-call.ts` (captions, usage). Why: one paid session lifecycle to keep correct.
- A call is authorised by the Supabase access token sent in the first `app.start` socket message and verified in the relay before `connectLive`. Why: browser WebSockets cannot send headers; never put the token in the URL.
- Live sessions take audio only: the user's camera is a local preview and is never sent anywhere; say so in the UI. Why: no static/fake features.
- English practice: rules (pronunciation score, progress summary) are pure in `src/lib/english-practice.ts` (tested in `src/test/english-practice.test.ts`); AI calls in `src/lib/english.server.ts`; server functions in `src/lib/english.functions.ts`. Why: scores must be computed in code, not guessed by the model.
- Speaking attempts are saved by the server function after transcription; recordings are never stored, and the target sentence is never sent to the transcriber as a hint. Why: the score must reflect what was actually heard.
