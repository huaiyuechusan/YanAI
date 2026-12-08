---
version: 1
slug: "web-src-app"
primary_target: "web/src/app"
related_targets: []
---

# Direction Brief — 颜AI (Gallery Alabaster & Sumi Black)

- Seed: `seed:fe28c73c3ef3a68e`
- Chosen scheme: 方案 D · 美术馆极简白 (Gallery Alabaster & Sumi Black — user selected)
- Palette:
  - Canvas ground: `#f6f6f4` (Alabaster paper)
  - Elevated surface: `#ffffff` (Pure gallery wall)
  - Subtle surface / inset: `#efefe9`
  - Hairline border: `#e5e5df` / Strong border: `#d4d4cc`
  - Primary ink & primary CTA: `#141413` (Sumi carbon black) on `#ffffff` (hover `#2b2b28`, disabled muted neutral `#d4d4cc` text `#8b8b84`)
  - Secondary / muted ink: `#62625c` (WCAG AA >= 5.7:1 on `#ffffff` and `#f6f6f4`)
  - Micro editorial accent: `#d9462f` (Cinnabar seal dot & key delta highlight; soft wash `#feece8`, ink `#b42d19`) — used sparingly (<3% of viewport), zero pink/magenta/purple anywhere.
  - Status semantics: Emerald `#0f6b43` on `#e8f6ee`, Amber `#9a5a08` on `#fef4e4`, Crimson `#b91c1c` on `#feeceb`.
- Navigation & Shell:
  - Full-width gallery-first shell (`max-w-[1680px]` for structured admin pages; full-bleed edge-to-edge for `/image` creative studio!).
  - Clean 56px top bar with brand mark (`颜` Sumi Black badge + `颜AI`), core studio/library links (`画图创作`, `图片归档`, `提示词库`) + grouped `管理后台 ▾` popover menu housing ALL admin modules (`用户管理`, `兑换码`, `账号池`, `注册机`, `渠道管理`, `模型管理`, `系统日志`, `系统设置`).
  - Automatic 1-click secondary admin sub-navigation rail (`用户`, `账号池`, `注册机`, `渠道`, `模型`, `兑换码`, `日志`, `设置`) whenever the admin is inside any management page — zero features lost, zero extra clicks.
- Creative Studio (`/image`) Architecture:
  - Full-bleed gallery stage with a collapsible/toggleable left session drawer (starts collapsed or compact rail on wide screens? Wait: let's make it cleanly toggleable via a top-left `历史记录` button + keyboard/click drawer, OR a crisp sleek left rail that doesn't leave dead empty voids — better: a sleek slide-over / toggleable left history drawer on `/image` so the gallery spans 100% width with zero dead columns, and clicking `会话历史 (N)` slides it smoothly open beside or over the gallery! Even better: on xl+ desktop, if there ARE conversations or when toggled open, it docks cleanly; by default the gallery breathes edge-to-edge and bottom floating prompt dock sits anchored at bottom center!).
  - Floating bottom-docked Prompt Composer capsule (`bg-white/95 backdrop-blur`, soft elevated gallery shadow):
    - Top row inside dock: mode segmented switch (`文生图` / `图生图`), model selector, aspect ratio pill selector, count selector, quick reference upload button (in edit mode or always accessible!), prompt library trigger (`提示词库`), quick preset chips strip right above or inside a clean popover so there is never an awkward 3-card orphan grid!
    - Main row: wide comfortable auto-sizing textarea (`Enter` or `Ctrl+Enter` to submit) + solid Sumi Black `生成图片` CTA button with crisp spinner/loading state.
  - Gallery Empty State:
    - Clean museum-curated inspiration showcase (balanced 4-column editorial artwork grid with crisp hover overlays "点此填入提示词", zero cluttered infographic text blocks, zero dead white voids!).
- Admin & Auth Pages:
  - Crisp hairline-bordered white cards on `#f6f6f4` alabaster ground, tabular numbers, quiet headers with primary Sumi Black actions, zero colored glow shadows, zero pink/rose/magenta residues, 100% preserved functionality across all 20 routes.
