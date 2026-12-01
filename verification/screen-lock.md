# Screen lock

Authority: `FA-98` and `FA-99` in `model/ids.toml`, scenarios in `features/suites/screen-lock.feature` and
`features/suites/screen-lock-studio.feature`. Both extend the Prism id feature in `app/product.json`.

Lock is in Studio's Prism ID menu, under Help, and on Ctrl+Alt+L. It looks and behaves like the Windows lock screen. The time
and date sit over the visitor's wallpaper. Any key, click or tap shows who is signed in. The passkey bound to
their Prism ID on this device unlocks it, then "Welcome", then Foundry again.

## The decision (FA-98)

`ScreenLock` (`app/src/ScreenLock.lex.tex`) answers a `lock ` request in Foundry's kernel, which `dispatchApplication`
routes beside `grant ` and `workspace `. There are three kinds of request.

- **Lock now** is always `locked`: whoever is at the screen may lock it.
- **Idle** carries the seconds since the last input. 300 or more is `locked`; fewer is `awake`.
- **Unlock** carries six facts the shell established from a WebAuthn assertion:
  1. a passkey is bound to this Prism ID on this device;
  2. the person was present;
  3. the person was verified (PIN, face or fingerprint);
  4. the assertion answers this lock's challenge, for this origin and rp id;
  5. its signature verifies under the bound key;
  6. the challenge is fresh.

  The answer is `unlocked` only when all six hold. Otherwise it is the first refusal, by name.

`ScreenLockProofs` holds eight theorems. Six of them state that no unlock passes without each fact. Two state that the idle
limit locks at 300 seconds and never sooner. Thirteen `lockWords_` theorems are proved by evaluation, and `lockAcceptance`
replays each of them as an acceptance vector. Two further vectors cover the shapes that words cannot reach: a malformed word
and a request that is too large.

`screen_lock_fa_98` holds the theorems, the vectors and the dispatch to each other.

## The shell (FA-99)

The lock is the last block of `studio/shell/host.js`.

- **Passkey.** The first lock binds a platform passkey: `authenticatorAttachment: "platform"` and
  `userVerification: "required"`. On Windows that is Windows Hello. On a phone it is the device's own Face ID or fingerprint.
  The passkey's user handle is the Prism ID. Its record (`prism`, credential id, public key) is kept in the workspace store
  under `lock:passkey`, sealed to the Prism ID (FA-93), so an edited record does not open. A passkey bound under another
  Prism ID does not count.
- **Screen.** The locked screen is a modal `<dialog>` in a closed shadow root. It is in the top layer, and everything behind
  it is inert.
- **Unlock.** Every attempt mints a fresh 32-byte challenge. The shell reads each fact from the assertion: the clientData
  type, challenge and origin, the rp id hash, the UP and UV flags, and the ECDSA signature under the bound key. It asks the
  kernel. Only `unlocked` closes the screen.
- **No answer.** If the kernel gives no answer, Lock is not offered. A screen that is already locked stays locked.
- **Reload.** A flag in `localStorage` brings the locked screen back after a reload.
- **Idle.** The kernel is asked every 15 seconds while a passkey is bound.
- **Theme.** A round icon at the top right of the locked screen shows Foundry's current look and opens Immersive, Dark
  and Light. These are Appearance's looks (`appearance.js`), chosen through its own `setMode`, so the wallpaper and Studio's
  light or dark theme follow at once while the screen stays locked. The locked screen's background is the visitor's
  wallpaper, as Windows shows its picture: sharp behind the clock, then blurred into tinted glass behind the sign-in,
  lighter for Light and darker for Dark. Each choice, made here or in Appearance, is announced. `host.js` keeps the whole look
  under `ui:appearance` in the workspace store sealed to the visitor's Prism ID, and brings it back on load, so the look
  follows the visitor rather than one browser's storage.

**Layout.** Proportions follow the golden section. The group's centre is at 38.2% of the height. Sizes and gaps step through
Fibonacci numbers: 13, 21, 34, 89, 144 and 233 px. The avatar's glyph is 61.8% of its circle. Motion runs at 233 and 377 ms.

**Test.** `studio/tools/screen_lock.test.mjs` lifts the block from `host.js` as written. It runs it against a stand-in
kernel that records each request, and a stand-in authenticator that signs real WebAuthn assertions with a P-256 key. Its six
tests check that:

1. Lock binds a platform, user-verifying passkey whose user handle is the Prism ID, keeps its record, and shows the modal.
2. A fresh assertion reaches the kernel as six yes facts, and `unlocked` closes the screen.
3. Each defect leaves the screen locked:
   - a forged signature, passed as `valid` 0;
   - an unverified person, passed as `verified` 0;
   - an assertion for an earlier challenge, passed as `challenge` 0;
   - another Prism ID, passed as `bound` 0.
4. A kernel with no answer offers no Lock, and a reload while locked shows the locked screen again.
5. Idle time is asked of the kernel, and only its `locked` locks.
6. A kept look is restored through Appearance. A look chosen on the locked screen goes through Appearance and repaints the
   screen, and the press does not reach the screen, so it does not unlock.

`screen_lock_studio_fa_99` runs the test through the shared Node runner and requires exactly six passes.

**Seen.** The block was run in Chromium over a stand-in page, at 800 by 600 and at 375 by 812. The checks were the clock, the
sign-in, a refusal by name, Welcome, the return to the page, and the look menu switching to Immersive, with the wallpaper behind the clock.

## Planted defects

Both were run on 2026-12-01.

**FA-99: unlock on any answer.**
- **Defect.** In `host.js`, `if (answer !== "unlocked")` became `if (!answer)`.
- **Command.** `node --test studio/tools/screen_lock.test.mjs`
- **Diagnostic.** Test 3 fails (`# pass 5`, `# fail 1`): a forged assertion opened the screen.
- **Restored.** `# pass 6`, `# fail 0`.

**FA-98: unlock without user verification.**
- **Defect.** On a relocked copy, `unlockCode` lost its `verified` test.
- **Command.** `prism-code check --project app`
- **Diagnostic.** 445 of 448 theorems were proved. Three were refused: `unlockOnlyWithVerificationHolds` ("not proved: no
  proof found"), and `lockWords_unlockWithoutVerifiedRefused` and `lockWords_unlockFactTwoIsNo` ("declaration type
  mismatch").
- **Restored.** 448 of 448 proved, and 404 of 404 acceptance vectors pass in the reference evaluator.

## Gate

`just vv` could not run in the pinned SDK image on the authoring machine: Docker there could not resolve `ghcr.io`, so the
image was not pulled. CI's `acceptance / ubuntu-24.04` runs it in that image on this change. On the authoring machine:
`prism-code check` 0.11.14 proved 448 of 448 theorems on a relocked copy, 404 of 404 acceptance vectors pass in the reference
evaluator, `cargo fmt --check` passes, the projection is current, and the screen lock, MCP bridge, in-tab kernel, shell UI and
build look tests pass.

## Line budget

The lock adds 100 non-Prism lines to `host.js`, 11 to the sidebar, 3 to `appearance.js`, 13 to the conformance tests and 89
in its test file. To pay for them, three v2 prototypes that no build reads were retired: `v2/compare`, `v2/probe-app` and
`v2/probe-view`. They remain at `b2fa9507`. Non-Prism code has as many lines as its parent and 8 fewer files.

## Not yet

- **Kernel pin.** Studio's kernel is the guest `studio/KERNEL_REV` pins, and that guest predates `lock `. Until the
  `kernel-pin` flow re-pins it after this merges, the guest answers no lock request, so Lock is not offered. This is the
  same fail-closed path as FA-97.
- **Every Prism app.** A lock that spans every Prism app on the device, with the passkey on a Prism ID persona and every tab
  locking together, belongs in the frame and Prism ID upstream (holospace-shell, stitch). It is not built here.
- **Workspace keys.** Locking does not close the workspace keys. Work in progress, such as an AI turn or a sync, keeps
  writing behind the lock, as apps keep running behind Windows' lock screen.
