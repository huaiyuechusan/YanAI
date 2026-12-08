# Design System — 颜AI (Gallery Alabaster & Sumi Black)

> Direction: **方案 D · 美术馆极简白 (Gallery Alabaster & Sumi Black)** · `seed:fe28c73c3ef3a68e`

## 1. Visual World & Aesthetic Direction
- **Identity**: Self-hosted AI image creation studio and multi-user management workbench styled as a quiet editorial gallery — artwork takes full visual focus while controls stay crisp, monochrome, and restrained.
- **Core Rule**: Zero pink, magenta, or violet tints. Primary emphasis is achieved through Sumi Carbon Black (`#141413`) weight, spacing, and hairline structure, with a single micro cinnabar seal dot (`#d9462f`) reserved for the brand mark and active queue/error semantics.

## 2. Color System
| Token | Value | Role |
|---|---|---|
| `--background` | `#f6f6f4` | Alabaster canvas ground |
| `--card` / `--popover` | `#ffffff` | Pure gallery wall cards, tables, modals |
| `--secondary` / `--muted` | `#efefe9` | Inset tracks, table headers, subtle pills |
| `--border` | `#e5e5df` | Default 1px structural hairline |
| `--yan-border-strong` | `#d4d4cc` | Interactive hover border & floating dock rim |
| `--foreground` / `--primary` | `#141413` | Sumi carbon black ink & primary CTA (`18.4:1` on white) |
| `--primary-hover` | `#2c2c29` | Primary CTA hover |
| `--muted-foreground` | `#5f5f59` | Secondary copy & metadata (`>= 5.8:1` WCAG AA) |
| `--yan-cinnabar` | `#d9462f` | Micro brand seal dot (used `<1%` of surface) |
| Semantic Success | `#0f6b43` on `#e8f6ee` | Active accounts, completed turns |
| Semantic Warning | `#9a5a08` on `#fef4e4` | Queued turns, rate-limited accounts |
| Semantic Danger | `#b42d19` on `#feece8` | Failed tasks, destructive actions |
| Semantic Info | `#174e78` on `#eef5fb` | Image-to-image / edit badges |

## 3. Typography & Rhythm
- **Sans**: `"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`
- **Monospace**: `ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace` — used strictly for tokens, version numbers, aspect ratios, timestamps, quotas, and tabular counts (`tabular-nums`).
- **Headings**: `text-wrap: balance`, tight tracking (`tracking-tight`), no uppercase eyebrows above headings.

## 4. Layout & Navigation Architecture
- **Primary Top Bar (`56px`)**: Brand mark (`BrandLogo` · Sumi Black squircle with architectural geometric `Y` stroke & floating cinnabar `#d9462f` pigment drop, backed by `icon.svg`, `favicon.ico`, and `apple-icon.png`) + core creative/asset links (`画图创作`, `图片归档`, `提示词库`) + grouped `管理后台 ▾` popover menu containing all 8 admin modules (`用户管理`, `兑换码`, `账号池`, `注册机`, `渠道管理`, `模型管理`, `系统日志`, `系统设置`).
- **One-Click Admin Sub-Nav (`44px`)**: Automatically rendered below the top bar whenever an admin visits any of the 8 management routes, enabling 1-click switching across every backend module without cluttering the creative studio.
- **Creative Studio (`/image`)**: Full-bleed edge-to-edge gallery stage + collapsible left conversation history drawer (`历史记录 (N)`) + clickable 4-column inspiration showcase + floating bottom-docked Prompt Composer capsule (`yan-dock`) with always-accessible reference image upload, visual ratio selector, quick presets popover, and searchable prompt library modal.
- **Auth (`/login`, `/signup`)**: Responsive 2-column gallery exhibition + clean form split on desktop, single-column form on mobile.

## 5. Verification Baseline
- Contrast `>= 4.5:1` for body and muted copy; disabled buttons use clean neutral opacity (`0.4`).
- Themed scrollbars, caret color, selection highlight, visible form labels, and `aria-label` on icon-only controls.
