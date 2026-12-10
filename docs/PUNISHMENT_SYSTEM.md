# Love Punishment challenge system

## Status

Phase 4C is implemented locally as voluntary game challenges. It includes 80 safe starter templates, custom challenges, challenge lifecycle transitions, incoming invitations, submission/review, withdrawal, and server-authoritative wheel selection.

Punishments cannot force physical, sexual, financial, dangerous, humiliating, privacy-invasive, sleep-restricting, or freedom-restricting actions.

## State machine

proposed -> accepted -> in_progress -> submitted -> reviewed -> completed

Alternative states:

- declined
- cancelled
- withdrawn
- paused
- expired
- revision_requested

The invited participant voluntarily accepts or declines. Declining or withdrawing has no automatic deduction or replacement challenge.

## Challenge properties

Challenges include creator, invited partner, template, name, description, category, difficulty, estimated duration, dates, completion requirements, state, submission, review, and timestamps.

Supported categories are household, funny, romantic, creative, game, communication, relationship improvement, and custom.

## Challenge wheel

The database can create named wheels, weighted entries, and idempotent server-selected spins. A spin result is a proposal entry, not an automatically accepted challenge.

Mission retry is not implemented. Only supported existing game effects may become persistent state.

## Authorization

Challenge reads are couple-RLS scoped. Direct writes are revoked. Create, accept, decline, submit, complete, and withdraw use verified RPCs. Only the invited member can accept/submit/decline, and only the creator can complete. Former members cannot mutate old challenges.

The latest standalone runtime validation passed all 10 plan assertions; its database suite passed 387 pgTAP assertions across 13 files.
