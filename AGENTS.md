# AGENTS.md — SIVERA Dashboard

## Mission

Build and maintain the SIVERA web dashboard in this repository (`iamdayy/sivera-dashboard`). Read `DESIGN.md` before substantial UI or workflow changes.

## Repository boundaries

- This repository is frontend-only.
- The backend is maintained separately in `iamdayy/sivera`.
- Do not implement database, computer-vision, calibration, depth, ground-model, or volume algorithms here.
- Integrate with the backend over HTTP using its current OpenAPI contract.
- Do not claim a feature works just because it appears in a mockup or documentation.

## Existing stack and commands

Use the versions and scripts in `package.json`: Vue 3, TypeScript, Vite, Vue Router, Pinia, Tailwind CSS v4, Vitest, Vue Test Utils, and Playwright. Bun is expected.

**UI Components**: shadcn/vue (installed via `npx shadcn-vue@latest add <component>`). Use the registry components as building blocks; customize via Tailwind config and component props. Do not add Vuetify, PrimeVue, or another UI framework without explicit justification.

Useful commands:
- `bun install`
- `bun dev`
- `bun run type-check`
- `bun run build`
- `bun run test:unit`
- `bun run test:e2e`
- `bun run format`

Check `package.json` if a command fails or scripts change. Do not add Vuetify or another UI framework without explicit justification.

## API contract rules

1. Inspect the running backend's `/openapi.json`, relevant route declarations, schemas, and tests before adding or changing requests.
2. Configure the API origin with `VITE_API_BASE_URL`; commit only a safe `.env.example`, never real credentials.
3. Current backend authentication (Fase 3 RBAC, November 2026): end users log in with email + password and receive a JWT access token (15 min, sent as `Authorization: Bearer`, kept in memory only) plus a refresh token. `X-API-Key` remains as fallback for machine access when no user is logged in. Do not invent other auth schemes.
4. The current backend contract (RTSP → MJPEG live stream since 28 November 2026; MediaMTX/WHEP removed) mounts camera routes at `/api/v1/cameras` and `/api/v1/cameras/{camera_id}/...`. Store only the backend origin; apply the prefix once with `cameraPath()`. `/health`, `/docs`, and `/files` are outside that prefix. Verify deployment paths rather than assuming them.
5. Use exact multipart field names, response models, enum values, and status codes from the current contract.
6. Treat IDs as UUID strings.
7. Prediction requires active calibration, an active ground model/reference, and a depth scale. Show missing prerequisites clearly.
8. The current backend supports `upload`, `rtsp_frame`, and `latest_rtsp` through queued prediction jobs. Do not present browser playback or RTSP inference as verified without live evidence. RTSP sources must omit `file` and `timestamp`.
9. HTTP 202 returns a persisted `job_id`; use the prediction GET endpoints for status and paginated history. Do not invent cancellation/deletion endpoints. Aborting an HTTP request does not cancel backend work.
10. Render artifact URLs only when returned by the API.
11. Public playback at `/public/cameras/:cameraId` uses `GET /api/v1/public/cameras/{camera_id}/stream.mjpeg` and `VITE_API_BASE_URL`, without API keys or cookies (component `src/components/media/MjpegPlayer.vue`). The stream is `multipart/x-mixed-replace`, max 4 concurrent viewers, HTTP 429 when full. There is no WHEP signaling and no session to clean up on disposal. Preserve public error messages and surface the player's connection states. Do not log stream URLs. No live MJPEG end-to-end test exists yet; use `e2e/live-backend.spec.ts` for opt-in public-contract verification.

Historical note: before the MediaMTX backend update, this file documented unprefixed camera routes, unimplemented RTSP prediction, and synchronous upload prediction. MediaMTX/WHEP itself was removed on 28 November 2026 and replaced by direct RTSP → MJPEG live streaming. Those statements describe the old contract. Current depth readiness reads `/ground-models/{ground_model_id}/depth-scales/active`; calibration and ground-model GETs alone are insufficient.

## Security

- Never commit API keys, tokens, credentials, production secrets, or camera RTSP credentials.
- `VITE_*` variables are embedded in browser builds and are not secret storage.
- Do not put a privileged long-lived API key in frontend source or public environment variables.
- Prefer server-side secret handling for production; handle user-entered keys deliberately and never log them.
- Do not log image contents, credentials, or sensitive camera metadata.
- Treat API text and uploaded filenames as untrusted input.
- The refresh token is stored in `localStorage` (backend does not use HttpOnly cookies), so a successful XSS attack could steal it and impersonate the user until it expires or is revoked. Treat this as a known Fase 3 limitation: never render untrusted HTML, never log tokens, and prefer the future HttpOnly-cookie option from the RBAC plan when the backend supports it.

## Implementation conventions

- Prefer Composition API and `<script setup lang="ts">`.
- Use explicit TypeScript types for API responses and UI state.
- Keep HTTP calls in `src/api/` or the repository's existing equivalent, not scattered through templates.
- Group feature code by domain where that fits existing conventions.
- Use Pinia only for state shared across routes/components.
- Avoid `any`; use `unknown` and narrow it when types are uncertain.
- Provide loading, error, empty, and success states for relevant components.
- Never silently convert missing numeric values to zero.
- Use clear Bahasa Indonesia for the UI unless a technical identifier should remain unchanged.
- Every button, link, and control must perform a real action. Remove or clearly disable unfinished controls.
- Follow existing formatting and naming conventions; avoid unrelated rewrites.

## Testing and verification

- Add/update tests for request formatting, state transitions, error handling, and important components.
- Use Playwright for high-value end-to-end workflows where practical.
- Run type-check, relevant unit tests, and a production build before finishing.
- If a check cannot run, state why; never claim it passed without running it.
- Use the real backend contract when available. Do not weaken useful assertions just to make tests pass.

## Working process

1. Inspect existing files and conventions before editing.
2. Identify the feature and required API operations.
3. Verify request/response schemas and prerequisites.
4. Implement the smallest cohesive change.
5. Add tests and update documentation when behavior changes.
6. Report changed files, commands run, and known limitations.

## UX and prediction-readiness implementation rules

Treat these as product-correctness requirements, not optional polish.

1. **Preserve corrected readiness.** `measurementContext.ts` resolves actual active IDs before `readiness.ts` derives compatibility. The earlier unassigned `activeGroundModelId` defect is fixed. Retain regressions for compatible resources, missing ground model, calibration/model mismatch, missing intrinsics, and API/network failure. DepthScale page initialization must also fetch context when the camera is supplied in the URL query.
2. **Do not infer depth-scale readiness.** Inspect current live `/openapi.json` and implement readiness through the actual depth-scale endpoint/response contract. Readiness must include a depth scale compatible with the exact ground model and model version required by prediction. Remove stale documentation that says the public API cannot inspect depth-scale readiness only after confirming the deployed contract.
3. **One source of truth.** Avoid conflicting readiness rules in `readiness.ts`, `predictions.ts`, page components, and stores. Put prerequisite resolution in one typed service/domain function; UI components should render its result rather than reimplementing checks. If backend adds an authoritative readiness endpoint, use it instead of duplicating business logic.
4. **Never conflate service health and measurement readiness.** Backend health, API-key scope access, camera/stream status, calibration, ground reference/model, depth scale, worker availability, and prediction status are distinct signals. A successful `/health` request is not proof that inference can run.
5. **Model prediction as a persisted job.** For HTTP 202, keep the returned `job_id`, show queued/processing/done/failed states from the job endpoint, and preserve the user's context during polling/navigation where practical. A browser request abort is not cancellation. Do not show success until the persisted job reports completion and required result data is available.
6. **Actionable errors.** Map stable API error codes to Bahasa Indonesia messages with (a) what failed, (b) why it blocks the task when known, and (c) the next action or destination. Retry only transient/idempotent operations and explain when a new prediction job is required.
7. **Every relevant view has explicit states.** Implement loading, empty/unconfigured, ready, processing, success, partial-result, permission/network error, and recoverable failure states as appropriate. Disable an unavailable primary action with a nearby explanation and direct link to the missing setup step; do not rely on color alone.
8. **Evidence discipline.** Mock tests prove frontend behavior only. For camera playback, snapshots, queued inference, artifact previews, and complete measurement flows, add a real-backend integration/E2E path where available. Mark skipped tests and unavailable hardware/model prerequisites explicitly; never report them as verified.
9. **Change sequencing.** Prioritize (P0) readiness correctness and regression tests; (P1) real depth-scale readiness and job-state/error handling; (P1) first-time setup and measurement journey; (P2) result explainability and visual refinement. Avoid unrelated rewrites.

Depth contract aligned 26 October 2026: creation accepts optional source key `test_image`, model, and clipping. Send the uploaded source with points from its undistorted preview; wait for successful preview decoding. Omitted source retains the first-calibration-image fallback. `model_identity` records weights/preparation; active GET returns 409 for `depth_scale_identity_missing`, `depth_scale_model_mismatch`, or `depth_scale_invalid_saved_fit`, with recovery to new scale creation. Model unavailable is 503. Historical list/detail can still show legacy scales. Backend migration head is `012_remove_whep_sessions` (was `011_local_runtime` before the 28 November 2026 WHEP removal); regenerate unregistered legacy previews and refit legacy scales. Verify deployment version before using the updated contract.

Before closing work, report the files changed, tests actually run, whether they used mocks or a live backend, and any remaining unverified hardware/model behavior.


## User journey and account-management rules

- Design for one organization in the current release. Keep UI/domain boundaries ready for future multi-organization support, but do not add tenant selectors, organization CRUD, or pretend tenant isolation exists.
- Primary journey: sign in/session restore (supported since Fase 3 RBAC: login page, Pinia auth store, route guards, silent refresh, logout) → dashboard → readiness/setup → create measurement → persisted job status → result review → history/repeat measurement.
- Before implementing login, logout, invitations, user CRUD, roles, or session refresh, inspect the current backend auth model and OpenAPI. Login/logout/roles/session refresh are implemented (Fase 1–3); user and API-key CRUD exist in the backend API (Fase 2) and have dashboard pages since Fase 4 (`/dashboard/users`, `/dashboard/api-keys`, Admin-only; the Settings API-key input was removed in Fase 4). Do not implement fake frontend-only accounts or store privileged API keys as public VITE_* secrets.
- Roles are real and server-enforced since Fase 1–2: Administrator manages access and permitted configuration; Operator runs measurements and reviews results; Viewer reads permitted results/history. The dashboard hides actions the current role cannot perform (Admin hides "Jalankan Prediksi Baru"; Operator/Viewer hide camera management); backend authorization remains the security boundary.
- Protect routes for usability, but treat backend authorization as the security boundary. Hide or disable actions the current principal cannot perform and handle 401/403, expired sessions, conflicts, and network errors explicitly.
- User-management UI, if supported by the backend: searchable user list, clear role/status, create/invite through supported flows, role changes with confirmation, deactivate/reactivate with confirmation, and safeguards against removing the last administrator where applicable. Never invent endpoints.
- Acceptance: a new operator can identify the next setup action; a failed or blocked measurement explains recovery; account/access errors do not look like system outages; history and result access follow permissions; unsupported auth/user-management features are clearly marked unavailable rather than mocked.
