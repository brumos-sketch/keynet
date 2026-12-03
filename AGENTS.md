<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- Locker API (/api/public/locker/*) authenticates by Bearer API key; only its SHA-256 hash is stored on kiosks, shown once on generation. Why: a DB leak must not expose usable keys.
- Device enrollment for lockers and assisted tablets uses type-bound, admin-approved ten-minute claim codes and a device-generated 256-bit secret; derive credentials using HMAC, persist hashes only, deliver retryably until acknowledgement, and serialize approval/delivery/revocation with database locks. Why: pairing must survive lost responses without exposing keys or allowing replay after revocation.
- Assisted terminals persist their device credential in browser storage and revalidate it on reopening and every operation; retain it on network errors, discard it on confirmed revocation, and never fall back to a numeric point login. Why: closing the browser must not require pairing again or bypass administrator revocation.
- Monthly code validation and stay rotation execute in a service-only database transaction locking the point and key; keep movement logging in that transaction. Why: concurrent retries must not allocate duplicate positions or leave a returned key without its next stay.
- Run the monthly PostgreSQL procedures against isolated PGlite fixtures in tests, never production keys. Why: the same SQL can be checked end-to-end without operating a real locker.
- Share stay-code edit eligibility between the host UI and server validator. Why: the edit action must match the operation allowed for each plan and stay state.
- Interpret access-code date/time windows in Argentina local time across SQL and server validation. Why: UTC comparisons can open a compartment outside the user's chosen hours.
- Use the shared movement-history formatter for histories and movement notifications, preserving recorded actors and marking missing attribution explicitly. Why: display must not omit actions or invent traceability.
- Nearby-point threshold and top-N selection live in src/lib/geo.ts (NEAR_POINT_MAX_KM, nearestPoints, shouldOfferPointRequest); point requests use the signed-in user's identity, no contact form. Why: one rule for wizard and tests.
- Public boarding passes use an explicit safe-field projection and their database RPC returns NULL for deposit_code; internal procedures are service-only and waitlist writes go through validated server submissions. Why: direct Data API calls must not bypass secret filtering or submission validation.
