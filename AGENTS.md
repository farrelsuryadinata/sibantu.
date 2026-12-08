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

## SiBantu architecture

- Status labels/colours and who may change a status live in `src/lib/status.ts`; page access per role lives in `src/lib/akses.ts`. Why: one source for UI, route guards and tests.
- Status changes go only through the `ubah_status_pengajuan` database function, never a direct table update. Why: it enforces role rules and writes the verification history and recipient row atomically.
- Roles are stored in `user_roles` and checked with `has_role`; new sign-ups always get the default role from the signup trigger. Why: prevents privilege escalation.
- Signed-in pages live under `src/routes/_authenticated/` and read `role`/`profile` from that layout's route context; role-restricted pages use `jaga()` in `beforeLoad`. Why: no per-page auth code.
- Signed-in pages query data from the browser client under row-level rules, with shared query definitions in `src/lib/data.ts`. Why: the database is the access boundary.
- UI text is Indonesian; colours come only from tokens in `src/styles.css`.
- Solana network, RPC URL, explorer links and signature/transaction checks live in `src/lib/solana-tx.ts` (pure, tested); the network constant is the only place the cluster is chosen. Why: one switch, and no accidental Mainnet use.
- Phantom is reached only through `src/lib/phantom.ts` and the `WalletProvider` context; Solana Web3.js is loaded on demand in `src/lib/solana.ts` and never on the server. Why: browser-only code stays out of server rendering.
- Wallet addresses and blockchain transaction rows are written only by server functions in `src/lib/wallet.functions.ts` after a signature or on-chain check; the tables grant no insert/update to signed-in users. Why: unverified wallets or transactions cannot be stored.
- Smart contract integration will extend `src/lib/wallet.functions.ts` and `src/lib/solana.ts`; until one exists, UI text must not present recorded transactions as official on-chain proof of aid.
- Groq is called only from the server functions in `src/lib/asisten.functions.ts`; the model fallback order lives there. Why: the API key never reaches the browser.
- What the AI provider may see is assembled only by `src/lib/asisten-konteks.ts` (pure, tested) from rows read with the caller's own session; the assistant has no write path. Why: row-level rules bound the assistant, and applicant identity fields never leave the app.
- Chat UI is composed from `src/components/ai-elements/`; the assistant conversation is kept in component state only. Why: the owner chose a single, unsaved conversation.
- `vite.config.ts` aliases `rpc-websockets` to its browser build. Why: the server build must resolve Solana Web3.js's on-demand import even though it only runs in the browser; removing the alias breaks the build.
