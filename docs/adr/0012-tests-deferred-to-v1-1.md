# ADR-0012 — Ship v1 without automated tests

**Status:** Accepted · 2026-12-01

## Context

The rewrite replaces a system that also had no tests. The owner chose to reach a
working v1 first and add tests as the first item of v1.1.

## Decision

No test suite, no test runner and no CI test job in v1. Each roadmap step is verified
by hand against the running service, and the pull request's Testing section records
the commands used. Type checking runs in CI on every pull request from step 2.

## Consequences

- Faster to a usable library.
- Regressions are found by using the app. The parts most likely to break silently
  are the ones hardest to notice by eye: the 32 MB cap, hash verification, the mood
  cap, and the public-flag check on media routes.
- The public-flag check is an access control with no test behind it until v1.1. It
  gets a manual check on every step that touches media routes.
- Code written without tests is not automatically shaped to be testable. v1.1 will
  include some restructuring, not only adding test files.
- "Step 2 is proven" still means the SHA read back off `/health`; that check does not
  depend on a test suite.
