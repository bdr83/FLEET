# Changelog

## Unreleased — security batch B (branch scope)
- Branch scope enforced by PostgreSQL row-level security on every table with `branch_id` (tasks, vehicles, workers, rental agreements); every screen, including sector screens, inherits it. Migration `0045_branch_scope`.

## Unreleased — Phase 0 audit + security batch A
- Audit docs in `docs/audit/` (system audit, feature matrix with sector readiness, architecture, roadmap, acceptance criteria, progress log).
- Rate limits per client IP and per account on login, register, OTP, password reset, refresh and company token (429 + Retry-After, tunable with `RATE_LIMIT_<RULE>`).
- Real client IP behind q8-nginx and the dashboard BFF (`trust proxy` for private hops; the BFF forwards X-Forwarded-For and User-Agent).
- Device and session management: list devices, sign out one device or all others; signed-out devices are refused on their next request.
- Changing a password signs out other devices in every company; a reset signs out all of them; a reused refresh token signs the user out at once.
- Audit log without the 200-row ceiling: cursor pages and filters (kind, item, actor, period) in the API and the settings screen.
- Security headers on every API answer; `x-powered-by` removed.
- Migration `0044_session_security` (new columns and indexes only).
