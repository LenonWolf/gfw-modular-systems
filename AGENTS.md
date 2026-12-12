<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## UI brand guidelines

Before planning or implementing UI changes, including through OpenSpec, read
`docs/brand-guidelines.md` and follow its official color palette. Apply this to
new screens, components, and updates to existing UI. Include palette and contrast
checks in UI implementation tasks.

## UI UX Pro Max

When using `ui-ux-pro-max`, read `docs/brand-guidelines.md` before generating
design recommendations. The official manual takes precedence over the skill's
catalog and any generated `design-system/MASTER.md`. Preserve the palette
`#A4F4CF`, `#A9C2B6`, `#688F7D`, `#315C48`, `#113323` and reuse the existing
Tailwind theme tokens. Adapt suggestions to this brand instead of replacing it.
Check text/background contrast, visible focus and reduced-motion states.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
