@AGENTS.md

## Project

- Plan + phase checklist: `docs/PLAN.md` — follow phase order.
- Layer boundaries are enforced by ESLint (`eslint.config.js`); keep services UI-free, components free of services/stores.
- Path alias `@/*` → `src/*`.
- Sensitive data rules (PLAN §5): never log secrets, never disk-cache decrypted content, DEK stays inside `services/crypto`.
- Before finishing: `npm run typecheck && npm run lint && npm test`.
