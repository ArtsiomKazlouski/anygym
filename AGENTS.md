<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# anygym: требования и изменения

- Требования и изменения ведутся в OpenSpec (`openspec/`). Новое поведение сначала оформляется как изменение (`/openspec-propose`), потом реализуется (`/openspec-apply-change`) и архивируется (`/openspec-archive-change`).
- Спеки заводятся по мере изменений: чего нет в `openspec/specs/`, то пока описано только в `docs/DESIGN.md` и коде.
- `openspec/specs/` — что система делает. `docs/DESIGN.md` — почему так и как устроено.
- Скиллы OpenSpec лежат в `.agents/skills/`, в `.claude/skills/` — симлинки на них. Руками не правятся: `openspec update` их перезаписывает. Свои правила — в `openspec/config.yaml`.
