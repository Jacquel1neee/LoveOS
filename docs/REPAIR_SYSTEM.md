# Relationship repair system

## Status

Phase 5A is implemented locally. It provides reconciliation invitations, accepted/active/completed/declined/need-more-time/paused/withdrawn states, private perspectives, explicit sharing, and a couple repair center. It does not use AI.

Declining or withdrawing reconciliation has no Love Coin deduction or punishment effect.

## Invitations

Either active member can create a repair invitation for the partner. The recipient can accept, decline, or request more time. The initiator can withdraw a pending or active invitation.

## Private perspectives

Each participant has one perspective record per session. Perspective drafts are private by RLS and remain hidden until the author sets `shared=true`. A shared perspective is visible to the active partner but never authorizes a cross-couple session.

The perspective includes what happened, feelings, perspective, needs, hope to be understood, willingness to change, and preferred next steps.

## Repair tasks

At least 60 repair task templates are seeded. Repair tasks may later integrate with mission infrastructure through normal authorized confirmation workflows. No repair task is auto-created or rewarded for conflict.

## Validation

Database tests cover invitation states, private perspective isolation, explicit share visibility, completion, direct-write denial, cross-couple isolation, and former-member access.

The PWA browser test verifies that mobile navigation opens the repair center, its localized heading is visible, and the unavailable local-auth service status is displayed when no client is configured. Standalone runtime validation passed all 10 assertions; result: `.tsupgrader/runtime-validation/standalone-result.json`.

## Phase 5C local AI

Phase 5C local infrastructure requires both partners to consent to the exact canonical snapshot. Ollama `qwen3:4b` is verified for real synthetic structured inference. Cloudflare is documented but not configured or deployed.

Perspective edits, unsharing, or deletion invalidate all active AI snapshots and results. AI output is Zod-validated and never executes database actions or creates missions.

## Phase 5B guided programs

Seven predefined repair programs and 60 editable repair-task templates are available. Programs are flexible, voluntarily approved, and paused or withdrawn without penalties.

Mutual approval activates a repair program or activity. The existing mission service creates a zero-reward relationship-improvement mission only after both participants approve an activity and an authorized member creates the mission. Reflections are private until explicitly shared.

Private perspectives can be withdrawn or deleted through authenticated RPCs. Unshared perspectives are excluded by RLS and RPC response data. Former members cannot access old program or mission records.

## Phase 5C and 5D

Phase 5C binds canonical shared perspectives to exact dual consent and a local Ollama provider. Perspective changes invalidate consents and redact snapshots/results. Cloudflare remains unconfigured.

Phase 5D AI repair tasks are proposals. Both partners approve a suggestion before it creates an existing Love Mission. AI output never executes wallet, punishment, or mission actions directly.
