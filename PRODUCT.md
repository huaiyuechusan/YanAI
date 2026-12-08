# Product Context: 颜AI (YanAI)

## Summary
颜AI is a self-hosted AI image creation studio and multi-user management console built around OpenAI-compatible image generation and editing APIs.

## Platform
web

## Audience
- **Personal creators**: Generate and edit images via text-to-image and image-to-image workflows, reuse curated prompt presets, browse and download personal archives, manage WebDAV sync, and configure personal quotas or custom channels.
- **Self-hosted administrators**: Manage personal users, ChatGPT account pools, auto-registration jobs, shared prompt libraries, image archives, upstream channels, model pricing, redeem codes, call/audit logs, and system settings.

## Core Surfaces
- **Authentication** (`/login`, `/signup`): Personal email/password or Linux DO OAuth entry, plus administrator key entry.
- **Image Studio** (`/image`): Primary creation workspace combining conversation history, result gallery with lightbox & iterative editing, and prompt/reference-image composer.
- **User Workspace** (`/my-images`, `/prompt-manager`, `/profile`): Personal asset library, prompt curation, quota redemption, and personal image channel settings.
- **Admin Console** (`/users`, `/accounts`, `/register`, `/prompt-manager`, `/image-manager`, `/channels`, `/models`, `/redeem-codes`, `/logs`, `/settings`): Dense, scan-first operational surfaces for managing accounts, routing, billing, archives, and diagnostics.

## Brand & UX Principles
- **Mode**: Operate (with an Experience-adjacent gallery focus inside `/image` and `/my-images`).
- **Voice**: Clear, direct, calm Chinese UI copy; actions name what they do, and status indicators stay scannable.
- **Constraints**:
  - Preserve all existing routes, API contracts, localforage auth/session flows, and feature capabilities.
  - Static export (`output: 'export'`) via Next.js 16 + Tailwind CSS v4 + Radix UI, served directly by FastAPI in production.
  - WCAG AA contrast (≥ 4.5:1 body text, ≥ 3:1 large text) and keyboard/touch accessibility across desktop and mobile viewports.
