# Research — App Lock & Private Vault UX/Security Patterns

Scope: how password managers, private photo/file vaults, messenger app-locks and platform biometric APIs handle **login/logout, biometric fallback, auto-lock timing, vault unlock/re-lock, key storage, decoy options and the friction-vs-security tradeoff** — and what oG should copy.

Sources are inline; a consolidated list is at the end. This is design research, not a spec.

---

## 0. The one distinction that shapes everything: log in vs unlock vs lock vs log out

Password managers are explicit that these are different states, and oG should be too. Bitwarden's "Understand Log in vs. Unlock" and its vault-timeout docs are the clearest reference ([Bitwarden](https://bitwarden.com/help/vault-timeout/)).

| State | Meaning | What's in memory/disk | How you get back |
|---|---|---|---|
| **Log in / sign in** | Establish identity, fetch/decrypt the vault key | Vault key derived from master password (and 2FA) | Full auth: password + 2FA; requires network for cloud managers |
| **Unlock** | Re-open an already-provisioned vault | Vault key cached locally (often wrapped by a Keystore key) | Master password, PIN, or biometrics — offline |
| **Lock** | Drop the decrypted key/session, keep encrypted data on device | Encrypted vault only | Unlock (offline) |
| **Log out** | Purge the vault and session from the device | Nothing (or only account metadata) | Full login again, usually online |

Why this matters for oG: it is **local-first with no account**, so the "log in" step has nothing to authenticate against. In oG terms:

- **Login ≈ first-run vault setup** — user picks a passphrase (and optionally enables biometrics). There is no server to call.
- **Unlock** is the everyday action (biometric or passphrase).
- **Lock** is the default end-of-session action (keep encrypted data, clear keys from memory).
- **Log out** is a stronger, user-triggered action: lock + clear cached keys + optionally hide the vault's existence. It should require the full passphrase, never biometrics.

Conflating "lock" and "logout" is the most common design error. Lock is frequent and cheap; logout is rare and destructive.

---

## 1. Password managers

### 1Password

**Login model.** Account password + per-account **Secret Key** (device-stored, 34-char) for first sign-in on a new device; the password is never transmitted and the Secret Key never leaves the device ([About your Secret Key](https://support.1password.com/secret-key-security/), [security model](https://support.1password.com/1password-security/)). Biometrics never replace the account password; they gate a wrapped copy of the Master Key.

**Biometric key architecture (Android) — the pattern to copy.** 1Password documents it exactly ([About biometric unlock security](https://support.1password.com/android-biometric-unlock-security/)):

1. **Random Key** — generated in the Android Keystore, requires authentication.
2. **Authenticated Key** — produced only after a successful biometric prompt; never stored on device.
3. **Master Key** — a copy is encrypted with the Authenticated Key and stored in the app's sandboxed preferences. A second copy is encrypted with the account password.

Result: data can't be decrypted without the Master Key; the Master Key can't be decrypted without the Authenticated Key; the Authenticated Key can't be produced without biometrics. **Biometrics are cryptographically enforced, not a UI gate.**

**Enrollment-change handling.** Adding/removing fingerprint/face/iris **invalidates the Keystore Random Key**. 1Password detects this, deletes the key, turns off biometric unlock, and requires the account password to re-enable. It also requires the account password after several failed biometric attempts and after the "Confirm my account password" interval elapses ([biometric unlock](https://support.1password.com/android-biometric-unlock/)).

**Auto-lock knobs (Android/iOS)** ([unlock & auto-lock](https://support.1password.com/unlock-auto-lock/)):

- Unlock using biometrics **or** device passcode.
- **Require account password** — interval before the password is demanded again.
- **Lock when device locks.**
- **Auto-lock on exit** — timeout after leaving the app.
- (iOS) **Unlock with device** — auto-unlock for up to 10 minutes after the device unlocks.

**Travel Mode** — temporarily removes all vaults not marked "safe for travel" from the device, for border searches ([Travel Mode](https://support.1password.com/travel-mode/)). This is the closest mainstream analogue to oG's "hide the vault" / duress story, and it is a *visibility* control, not a decoy.

**Takeaway:** two-key design (password-wrapped + biometric-wrapped copies), explicit "password still required sometimes", biometric auto-disable on enrollment change, lock-when-device-locks, and a visibility mode for hostile situations.

### Bitwarden

**Login vs unlock.** Login always requires master password / trusted device / passkey (plus 2FA). **Biometrics can only unlock, never log in** ([biometrics](https://bitwarden.com/help/biometrics/)). On desktop the biometric option is greyed out on first launch/restart until a standard unlock happens.

**Vault timeout** ([vault timeout](https://bitwarden.com/help/vault-timeout/)):

- **Timeout** — inactivity measured by interaction with Bitwarden, not system idle.
- **Timeout action: Lock (default)** — keeps vault data on device; unlock offline with password/PIN/biometrics, no 2FA.
- **Timeout action: Log out** — removes all vault data; re-login needs password + 2FA and a network connection.
- **Never** is allowed but stores the encryption key **unencrypted** on the device; Bitwarden warns strongly against it.
- Trusted devices must have a PIN or biometrics enabled, otherwise timeout always logs out.

**PIN** ([Unlock with PIN](https://bitwarden.com/help/unlock-with-pin/)):

- Any characters, min 4, longer recommended.
- Optional "require biometric or master password when the app is restarted".
- **Logging out wipes the PIN** and its settings.
- Explicit warning that a PIN *weakens* local encryption vs the master password, and that turning off "require master password on restart" may leave sensitive data in memory.

**Takeaway:** a plain-language Lock/Log out toggle, an honest warning about the `Never` option, a PIN that is explicitly weaker than the master password, and a restart rule that forces the strong credential.

### Proton Pass

- Mobile biometric unlock is a settings toggle under **Security → Unlock with**; face/fingerprint replaces the password for unlocking, not for account recovery ([biometric setup](https://proton.me/support/biometric-setup-mobile)).
- Web app / browser extension use a **6-digit access PIN** plus a configurable **auto-lock duration**; **after three failed PIN attempts you must log in again** ([access PIN](https://proton.me/support/proton-pass-pin)).
- Proton Mail iOS (same design language) makes you pick **one** lock method — Face ID/Touch ID **or** PIN — and lets auto-lock range from **Immediately** to **After 60 minutes**; if biometrics fail or the PIN is forgotten, it falls back to the **device PIN** ([App lock](https://proton.me/support/touchid-and-pin-code)).
- Users have asked for a "lock on new biometric enrollment" behaviour; Proton's own feedback notes this as a gap, which is evidence that enrollment-change invalidation is not yet table stakes but is expected ([uservoice](https://protonmail.uservoice.com/users/6654234493-s-c)).

**Takeaway:** mobile leans on the OS biometric stack and the device lock; the app-specific PIN is a convenience layer with brute-force backoff (3 attempts) and a hard fallback to full login.

### Cross-manager comparison

| | 1Password | Bitwarden | Proton Pass |
|---|---|---|---|
| Full login | account password + Secret Key (+ optional 2FA) | master password (+ 2FA) / trusted device / passkey | account password / passkey |
| Everyday unlock | biometrics, device passcode, account password | biometrics, PIN, master password | biometrics, PIN (web/ext) |
| Biometrics can log in? | No | No | No |
| Timeout actions | lock / lock-when-device-locks / auto-lock-on-exit | **Lock** vs **Log out** (log out wipes local vault) | auto-lock duration; mobile uses OS/app lock |
| Convenience credential | device passcode | PIN (warns it weakens encryption) | 6-digit PIN (3 failures → re-login) |
| Restart / cold start | password if interval elapsed; can use TPM/Windows Hello | "require master password on restart" option; PIN wiped on logout | biometric/PIN per settings |
| Enrollment change | biometric unlock disabled, password required | (platform-dependent) | user-requested, not confirmed |
| Hostile-search story | Travel Mode (hide vaults) | — | — |

---

## 2. Private photo / file vaults

### Dedicated vault apps (Keepsafe, Gallery Vault, iLockBox, etc.)

- **Lock types:** PIN, pattern, password, fingerprint/Face ID; many advertise AES-256 encryption and "military-grade" copy ([Keepsafe](https://play.google.com/store/apps/details/Private_Photo_Vault_Keepsafe?id=com.kii.safe), [Gallery Vault class of app](https://play.google.com/store/apps/details?id=com.saslabs.vault.keepsafe&gl=us&hl=en)).
- **Auto-lock timers** are a standard setting; one vendor documents **30 seconds / 1 minute / 5 minutes / …** ([Privara](https://privarahq.com/es-US/docs/settings-and-management)); others expose "auto-lock when the app closes".
- **Decoy vault / fake PIN** is a common differentiator: a second PIN opens a harmless vault ([iLockBox](https://apps.apple.com/pt/app/ilockbox-private-photo-vault/id1064360258), [Photos X](https://apps.apple.com/us/app/photos-x-private-photo-vault/id1447395772), [CAL](https://apps.apple.com/jp/app/cal-secret-photo-vault/id1455805579)).
- **Intruder selfie / break-in alerts** — wrong PIN quietly captures a photo (and sometimes GPS) and can notify the owner ([NoctaVault](https://apps.apple.com/us/app/noctavault-photo-vault-lock/id6760486737), [iLockBox](https://apps.apple.com/us/app/private-photo-vault-ilockbox/id1064360258)).
- **Disguise** — icon/name spoofing (calculator vault) and "fake crash" screens exist but are fragile and often flagged by stores/OS.
- Some offer **per-album PINs** ([Secure Folder class](https://apps.apple.com/co/app/secure-folder-private-vault/id6471090693)) — usually too much friction for a library app.

### Samsung Secure Folder

The strongest "container" reference ([Samsung](https://www.samsung.com/us/support/answer/ANS10001401/)):

- A **separate Knox container** with its **own lock type** (PIN/password/pattern + fingerprint), so the phone can be unlocked while the folder stays locked.
- **Auto lock Secure Folder** options; since Android 16 / One UI 8 the default is **"When screen turns off"** and the old "each time I leave an app" option was removed.
- **Enhanced encryption** toggle for content inside the folder.
- **Reset with Samsung account** recovery path.
- **Hide the existence** of the folder; Samsung is honest that it cannot be hidden from other app installers, adb/computer access, other apps, or device logs.
- Apps inside stop/notifications cease while locked.

### Android 15+ Private Space

Google's OS-level analogue ([Android Help](https://support.google.com/android/answer/15341885?hl=en)):

- Separate space with a **separate lock** (use device lock or choose a new one; fingerprint can be skipped).
- **Hide private space** existence; caveats: detectable by other apps, adb, logs.
- Recommends a **different Google account** so notifications/files don't leak across spaces.
- **No backup/restore of private-space app data**, and **no unlock-factor recovery** — forget the factor and the space is gone.
- Deleting private space requires the private-space lock and destroys data with no backup.

### What oG should take from vault apps

- Auto-lock timer as a first-class setting with an "immediately" option.
- **Re-lock when leaving the vault**, not just the whole app.
- **Screenshot/recents protection** while the vault is open: Android `FLAG_SECURE` blocks screenshots, screen casting and the recents thumbnail ([Android](https://developer.android.com/security/fraud-prevention/activities)); iOS has no direct equivalent, so obscure content on `UIScreen.capturedDidChangeNotification` / resign-active and detect capture ([iOS guidance](https://approov.io/knowledge/securing-user-level-functions-in-ios-applications)).
- Intruder selfie is a real pattern but is **not privacy-neutral** (it captures third parties' images) — flag it as opt-in and jurisdiction-sensitive, or skip it.
- Decoy vaults are a real product category but have hard limits (see §7).

---

## 3. Messenger app locks

### Signal

- **Screen Lock** toggle + **Screen Lock Timeout**; uses the phone's PIN/passphrase **or** biometrics. Explicitly **unrelated to the Signal PIN** ([Signal](https://support.signal.org/hc/en-us/articles/360007059572-Screen-Lock)).
- Android users can **manually lock immediately** from the notification tray ("Lock Signal"), sidestepping a too-long timeout.
- The minimum inactivity timeout has historically been ~1 minute (user reports ask for 0s / seconds), which is why the manual lock matters ([Signal issue #10424](https://github.com/signalapp/Signal-Android/issues/10424)).

### WhatsApp — the best "locked sub-folder inside an unlocked app" pattern

([WhatsApp Help](https://faq.whatsapp.com/764072925284841/?cms_platform=android))

- Per-chat lock; locked chats move to a **Locked chats** folder; peers are not notified.
- Unlock with **device authentication** (passcode/Face ID/fingerprint) **or a separate secret code**.
- **Notifications are scrubbed**: sender name and content hidden, replaced with "WhatsApp" / "WhatsApp: 1 new message".
- The locked folder can be **hidden entirely**, accessible only by typing the secret code.
- If the secret code is forgotten, the recovery path is **"unlock and clear locked chats"**, which deletes all locked content — explicit, destructive, honest.
- Media visibility can't be enabled for locked chats; backup/restore keeps them locked and still requires device authentication.

### Telegram

- Additional **passcode lock** with an **auto-lock timer**; **Secret Chats** are device-specific with self-destruct timers ([Telegram FAQ](https://telegram.org/faq)).

### Takeaway for oG

- Locking a *subset* of content (a vault inside the app) is now expected UX, not exotic.
- **Notification scrubbing is mandatory** for vault items: hide titles, content, and sender/section names on the lock screen.
- Offer a **separate secret code** as an alternative to biometrics, with a destructive-but-honest recovery path.
- Always provide a **manual "lock now"** affordance (Signal's notification action, 1Password's Lock menu item) — users who want zero trust can lock instantly without changing the timeout.

---

## 4. Platform biometric guidelines

### Android

Use `androidx.biometric` (`BiometricPrompt`, `BiometricManager`) rather than the deprecated `FingerprintManager` ([Android guide](https://developer.android.com/identity/sign-in/biometric-auth), [OWASP MASTG-KNOW-0001](https://mas.owasp.org/MASTG/knowledge/android/MASVS-AUTH/MASTG-KNOW-0001/)).

- **Authenticator classes:** `BIOMETRIC_STRONG` (Class 3), `BIOMETRIC_WEAK` (Class 2), `DEVICE_CREDENTIAL` (PIN/pattern/password). Class is decided by the device, not the app — ask `BiometricManager.canAuthenticate()` with the exact combination you will pass to the prompt.
- **Check before prompting:** `BIOMETRIC_SUCCESS` / `BIOMETRIC_ERROR_NONE_ENROLLED` / unavailable. On Android 11+ send users to `Settings.ACTION_BIOMETRIC_ENROLL` with `EXTRA_BIOMETRIC_AUTHENTICATORS_ALLOWED`.
- **Crypto-backed prompt:** pass a `CryptoObject` so success releases a Keystore key. `setUserAuthenticationParameters(0, AUTH_BIOMETRIC_STRONG)` requires authentication **per crypto operation**; a time-based key allows multiple operations within a validity window (deprecated `setUserAuthenticationValidityDurationSeconds` replaced it in API 30).
- **Enrollment invalidation:** biometric-only keys are invalidated by default when biometrics are enrolled/removed (`setInvalidatedByBiometricEnrollment`). Catch `KeyPermanentlyInvalidatedException` and route to a clean re-sign-in, never crash ([CryptoObject article](https://dev.to/charleshartmann/your-fingerprint-prompt-is-a-speed-bump-not-a-lock-android-biometrics-with-a-cryptoobject-16jc)).
- **Lockout:** after **5 failed attempts** the API locks out for **~30 seconds** (`BIOMETRIC_ERROR_LOCKOUT`), then `BIOMETRIC_ERROR_LOCKOUT_PERMANENT`; offer the screen lock / normal sign-in instead of looping the prompt ([AndroidX source](https://android.googlesource.com/platform/frameworks/support/+/refs/heads/androidx-biometric-release/biometric/biometric/src/main/java/androidx/biometric/BiometricPrompt.java)).
- **Negative button:** `setNegativeButtonText()` is incompatible with `DEVICE_CREDENTIAL` (the system draws its own fallback). `DEVICE_CREDENTIAL` combos are unsupported on Android 10 and lower — use `KeyguardManager.isDeviceSecure()`.
- **Anti-pattern:** `onAuthenticationSucceeded()` setting a boolean that opens the screen, with data unencrypted behind it. The prompt must gate a key, not a branch ([same article](https://dev.to/charleshartmann/your-fingerprint-prompt-is-a-speed-bump-not-a-lock-android-biometrics-with-a-cryptoobject-16jc)).

### iOS (Face ID / Touch ID, later desktop)

- Biometric data never leaves the Secure Enclave; the app gets a success/failure only. Keys are P-256, generated and used inside the Secure Enclave ([Apple](https://developer.apple.com/documentation/security/protecting-keys-with-the-secure-enclave)).
- **Keychain access control flags** ([Apple](https://developer.apple.com/documentation/security/restricting-keychain-item-accessibility), [reference](https://github.com/inekipelov/apple-platform-skills/blob/main/skills/authentication/references/keychain-biometric.md)):

| Flag | Behaviour |
|---|---|
| `.biometryCurrentSet` | Requires current biometry; **invalidated on enrollment change** — use for keys/tokens |
| `.biometryAny` | Requires biometry; survives enrollment change |
| `.userPresence` | Biometry **or** passcode — most flexible |

- **Accessibility class:** `kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly` is the most restrictive; item is deleted if the passcode is removed. Use `ThisDeviceOnly` variants for sensitive data.
- **Change detection:** compare `LAContext.evaluatedPolicyDomainState` to a stored value to detect enrollment changes ([Apple](https://developer.apple.com/documentation/localauthentication/lacontext/evaluatedpolicydomainstate)).
- **Fallback:** `deviceOwnerAuthentication` reverts to the device passcode automatically; `LAError.userFallback` means the user tapped the fallback button under a biometrics-only policy.

### Capacitor reality

- `@capgo/capacitor-native-biometric` stores credentials in the native Keystore/Keychain and exposes `verifyIdentity`, `getSecureCredentials` (requires `BIOMETRIC_CURRENT_SET` or `BIOMETRIC_ANY`), `isAvailable`, and a **resume listener** to detect biometric availability changes while backgrounded. Error codes include `USER_LOCKOUT`, `BIOMETRICS_NOT_ENROLLED`, `USER_TEMPORARY_LOCKOUT` (~30s), `PASSCODE_NOT_SET`, `USER_FALLBACK` ([plugin docs](https://capgo.app/docs/plugins/native-biometric/)).
- If oG needs the 1Password-style "biometric unlocks a wrapped Master Key" design, the plugin's credential store may be enough for a **vault key**, but a custom Capacitor plugin wrapping `BiometricPrompt` + `CryptoObject` is the more faithful implementation (the plugin is credential-oriented, not arbitrary-cipher oriented).

---

## 5. Key storage

| Platform | Store | Notes |
|---|---|---|
| Android | **Android Keystore** (hardware-backed; StrongBox where available) | Keys never leave secure hardware; bind to `BIOMETRIC_STRONG`; invalidate on enrollment change. **Never** store derived keys/passwords in SharedPreferences or plain files. |
| iOS | **Keychain + Secure Enclave** | P-256 keys only in the SE; use `.biometryCurrentSet` and `WhenPasscodeSetThisDeviceOnly`. |
| Web/desktop later | OS keychain / `window.crypto.subtle` | Per the sync architecture §7. |

Patterns observed:

- **Wrapped-master-key design (1Password):** keep a copy of the Master Key wrapped by the biometric-gated Keystore key, and another wrapped by the passphrase. Biometrics then unlock the same key material without ever becoming the root secret.
- **Passphrase-derived key (oG's existing §7 design):** Argon2id (3 passes, 64 MB) from the user passphrase; passphrase never leaves the device; vault items excluded from CRDT sync and only appear where the passphrase is entered.
- **Per-blob data keys** wrapped by the master key (§7.1) — limits blast radius and enables revocation.
- **Time-based vs auth-per-use:** `setUserAuthenticationParameters(0, ...)` = auth per operation (max security, most friction); a validity window = fewer prompts but a stolen unlocked session is usable for that window.
- **No telemetry / no cloud** is a hard requirement here: the key never syncs, so vault content can only be decrypted on a device where the user authenticates.

---

## 6. Auto-lock timing

Observed option sets:

| Product | Options |
|---|---|
| 1Password | Lock when device locks; auto-lock on exit (configurable); "require account password" interval; iOS "unlock with device" up to 10 min |
| Bitwarden | Vault timeout (inactivity, app-specific) + **Lock** vs **Log out**; `Never` stores key unencrypted (warned) |
| Proton Mail iOS | Immediately → After 60 minutes (one method chosen) |
| Proton Pass | Auto-lock duration; 6-digit PIN, 3 failures → re-login |
| Photo vaults | 30 s / 1 min / 5 min / …; "when app closes"; manual lock |
| Samsung Secure Folder | Default **when screen turns off**; "each time I leave an app" removed in One UI 8 |
| Android Private Space | Separate lock; no auto-lock timer documented (OS-level) |
| Signal | Screen Lock timeout (historically min ~1 min) + manual lock |

Design guidance:

- **Default should be "lock when the device locks" + a short background timeout** (30–60 s). The phone's own lock is the primary boundary; app lock is the secondary boundary for a borrowed-but-unlocked phone.
- **Immediate / 0-second option** must exist (Signal users ask for it; vault apps offer it), and a **manual "Lock now"** action is essential so security-conscious users are not held hostage by a 1-minute minimum.
- **Separate timers for app vs vault**: app lock 30–60 s background; vault lock 1–5 min or on-leave. The vault is the higher-value target.
- **Cold start should require the strong credential** (password), with biometrics available only after the first unlock — Bitwarden's "require master password on restart" and 1Password's "confirm account password" interval both encode this.
- **Grace window on return from background** (e.g., 30 s) is a common compromise: it avoids re-prompting when the user briefly switches apps, while still locking a truly abandoned app. App-lock utilities sell exactly this ("allow a brief exit, no re-auth within N seconds").
- **Never** is a legitimate choice but must be labeled as storing keys in a weaker state (Bitwarden's warning is the model).

---

## 7. Decoy options

What exists:

- **Decoy vault / fake PIN** — a second credential opens a harmless vault ([iLockBox](https://apps.apple.com/us/app/private-photo-vault-ilockbox/id1064360258), [NoctaVault](https://apps.apple.com/us/app/noctavault-photo-vault-lock/id6760486737), [Vaultaire](https://vaultaire.app/features/plausible-deniability/)).
- **Hidden folder + secret code** — WhatsApp hides the locked folder behind a code; absence is the deniability.
- **Travel Mode** — 1Password removes vaults from the device rather than faking them.
- **Duress in crypto wallets** — dual-slot vaults where every password maps to a plausible profile ([Xault](https://github.com/dboudreau00/Xault-Wallet), [MetroVault](https://github.com/gorunjinian/MetroVault/blob/main/docs/SECURITY.md)).

Honest limits — this matters for a privacy-brand product:

- **Perfect decoy vaults are not achievable.** "Decoy Password Vaults: At Least As Hard As Steganography?" (IFIP SEC 2017) concludes perfectly secure decoy vaults are infeasible and secure ones are at least as hard as steganography ([paper](https://iris.unitn.it/bitstream/11572/277588/1/IFIPSEC2017postprint.pdf)).
- Decoys leak through **metadata, sizes, timing, file counts, thumbnails, notifications, and backup artefacts**; an adversary who can inspect the device can often tell which vault is real.
- A decoy can create a **false sense of security** and can be worse than nothing if it encourages users to store the *real* secret in the "hidden" slot.
- **Intruder selfies** capture bystanders and raise legal issues; not a default-on feature.

Recommendation for oG: implement **absence-based deniability first** (hide the vault, hide notifications, Travel-Mode-style removal) rather than content-based decoys. If a decoy is offered, make it a clearly labelled **advanced** feature with a warning that it is not cryptographically deniable, and never let the decoy become the primary story.

---

## 8. Friction vs security tradeoffs

Evidence and patterns:

- **Too-frequent prompts get disabled.** Microsoft Authenticator's app lock (PIN/biometric, on by default, also required to approve notifications) is frequently cited as friction; the security-cheat-sheet guidance is explicit that security features must not harm usability or users will bypass them ([OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Mobile_Application_Security_Cheat_Sheet.html), [Microsoft](https://techcommunity.microsoft.com/blog/microsoft-entra-blog/microsoft-authenticator-app-lock-now-enabled-by-default/1257368)).
- **Time-constrained quick access works.** SnapApp (CHI 2016) showed users accept a **30-second** degraded-access window as a compromise between PIN friction and security ([paper](https://www.mmi.ifi.lmu.de/pubdb/publications/pub/buschek2016chi1/buschek2016chi1.pdf)).
- **Users prefer convenient defaults but accept friction for sensitive apps.** Re-authentication studies found users prefer non-transparent/stronger prompts for banking and photo apps, and prefer immediate lock for sensitive apps ([study](https://dspacemainprd01.lib.uwaterloo.ca/server/api/core/bitstreams/06d92d75-ea1f-439f-9435-8c6950a7530e/content)).
- **Auto-lock defaults drift short or long.** Field studies show many users keep the default, some set it to 0, others extend it ([CHI 2019](http://library.usc.edu.ph/ACM/CHI2019/1proc/paper163.pdf)); iPads commonly offer 2/5/10/15 min and Never, and many users pick a longer period ([study](https://labs.engineering.asu.edu/sites/g/files/litvpz6216/files/2023/07/C35.pdf)).
- **Biometrics shift the tradeoff, they don't remove it.** Because biometric unlock is cheap, users can afford a **longer, stronger passphrase** and more frequent locking (1Password's explicit argument). The password still has to exist for recovery, enrollment changes, and restart.
- **The "password vs PIN" ladder is the main friction dial.** PINs are fast but weaken local encryption (Bitwarden's warning); the standard resolution is PIN/biometrics for unlock, password for login/restart/sensitive actions.

Practical dials for oG:

1. **Biometrics on, passphrase for cold start and periodic re-confirm** (kills daily friction, keeps a strong root secret).
2. **Short app-lock timeout + manual lock now** (kills borrowed-phone exposure without nagging).
3. **Separate vault timeout, re-lock on leaving the vault** (protects the crown jewels without locking the whole library).
4. **Reprompt only for destructive/export actions** (delete vault, export, change passphrase, disable biometrics) — not for viewing.
5. **Grace window on background return** (30 s) to avoid switch-app nagging.
6. **Honest labels**: "Never stores your key unencrypted", "PIN is weaker than your passphrase".

---

## 9. Recommendations for oG

Framed against the brief's non-negotiables (local-first, private by default, biometric lock for private vaults) and §7.3 (Argon2id passphrase key, vault excluded from CRDT sync).

### Login / logout

- **No server login.** Treat first run as **vault creation**: user sets a passphrase; biometrics are offered as a convenience layer on top, never as the root secret.
- **Login screen = unlock screen.** "Log in" and "log out" are the user's vocabulary; implement them as unlock and lock. Offer an explicit **Log out** that locks, clears in-memory keys and cached secrets, hides the vault, and requires the passphrase (never biometrics) to return.
- **Logout should not delete content.** Keep encrypted vault data on device; logout clears keys/session, matching Bitwarden's "log out removes local vault data" only if the user explicitly wants that. Consider two levels: **Lock** (default, cheap) and **Log out** (clears session, strong auth required).
- **Passphrase recovery is impossible by design.** Say so. Provide an explicit **"reset vault"** destructive path (WhatsApp's "unlock and clear" pattern) rather than a fake recovery.

### Biometrics

- Use `BIOMETRIC_STRONG` + `DEVICE_CREDENTIAL` where available; fall back to the app passphrase otherwise.
- Bind a **Keystore key** that wraps the vault key (1Password model): biometric success releases the wrapped key; the raw passphrase-derived key is never stored.
- **Invalidate on enrollment change** (default Android behaviour) and on `KeyPermanentlyInvalidatedException`: disable biometric unlock, require passphrase, offer re-setup.
- Handle `LOCKOUT` / `LOCKOUT_PERMANENT` by falling back to device credential/passphrase, not by re-prompting biometrics.
- Require the **passphrase on cold start** and after a configurable "confirm passphrase" interval (1Password) or on restart (Bitwarden).
- If using `@capgo/capacitor-native-biometric`, prefer `BIOMETRIC_CURRENT_SET` and use its resume listener to detect enrollment changes while backgrounded.

### Auto-lock

- **App lock:** default **lock when device locks** + **30–60 s** background timeout; offer Immediately / 30 s / 1 min / 5 min / Never, with the Never warning.
- **Vault lock:** separate timer, default **1 min** or **on leaving the vault**; offer Immediately for high-threat users.
- **Manual "Lock now"** always available (menu + optional notification action, Signal-style).
- **Cold start** requires passphrase; biometrics only after first unlock.
- **Grace window** of ~30 s on background return to avoid nagging.

### Vault unlock / re-lock

- Vault is a **sub-space inside the app** (WhatsApp locked-chats model), with its own lock and its own timeout.
- Re-lock when the user navigates out of the vault or the timer expires; keep the rest of the library usable.
- **Notification scrubbing** for vault items: no titles, no sender/section names, generic "oG: 1 new item".
- **`FLAG_SECURE` on Android** while the vault is open; iOS obscuring on resign-active/capture detection.
- Reprompt (passphrase, not biometrics) for: export vault, delete vault, change/disable passphrase, disable biometrics.

### Decoy

- Ship **absence-based** controls first: hide vault entry, hide notifications, Travel-Mode-style temporary removal, secret-code access.
- If a decoy vault is built, label it **advanced** and warn that it is not cryptographically deniable; do not use it in marketing as a security guarantee.
- Skip intruder selfies by default (privacy/legal exposure); if offered, make it explicit opt-in.

### Copy / UX details worth stealing

- "Biometric unlock can be turned off if your device biometrics change; you'll need your passphrase." (1Password)
- "Logging out wipes your PIN." (Bitwarden)
- "Never stores your encryption key unencrypted." (Bitwarden)
- "Locked chats are closed when you lock your device." (WhatsApp)
- "If you forget your code, you can recover your hidden items by clearing them — this deletes their contents." (WhatsApp)

---

## 10. Open questions for oG

1. Is there one vault passphrase, or per-vault passphrases? (Per-vault is more friction; per-vault keys are better isolation.)
2. Should logout clear decrypted content from disk, or only keys from memory? Bitwarden's two actions suggest offering both.
3. What happens to vault items on a paired desktop? §7.3 says they only appear where the passphrase is entered — confirm the desktop flow is a full passphrase entry, not biometric-only.
4. Is "hide vault" (absence) enough for the brand promise, or is a decoy required by the roadmap? Recommend absence-first.
5. Auto-lock defaults: 30 s vs 60 s app lock; 1 min vs on-leave vault lock. Needs a user decision.
6. Do we need a "time-constrained quick access" (SnapApp-style 30 s window) for the vault, or is that a hole in the threat model?

---

## 11. Sources

**Password managers**
- 1Password — unlock & auto-lock: https://support.1password.com/unlock-auto-lock/
- 1Password — Android biometric unlock: https://support.1password.com/android-biometric-unlock/
- 1Password — biometric unlock security (Keystore Random Key / Authenticated Key / Master Key): https://support.1password.com/android-biometric-unlock-security/
- 1Password — Secret Key: https://support.1password.com/secret-key-security/
- 1Password — Travel Mode: https://support.1password.com/travel-mode/
- Bitwarden — vault timeout (Lock vs Log out): https://bitwarden.com/help/vault-timeout/
- Bitwarden — unlock with PIN: https://bitwarden.com/help/unlock-with-pin/
- Bitwarden — unlock with biometrics: https://bitwarden.com/help/biometrics/
- Proton Pass — biometric setup (mobile): https://proton.me/support/biometric-setup-mobile
- Proton Pass — access PIN (3 failures, auto-lock): https://proton.me/support/proton-pass-pin
- Proton Mail — Face ID/Touch ID/PIN app lock: https://proton.me/support/touchid-and-pin-code

**Vaults / containers**
- Samsung Secure Folder (lock types, auto lock, enhanced encryption, reset): https://www.samsung.com/us/support/answer/ANS10001401/
- Android 15 Private Space: https://support.google.com/android/answer/15341885?hl=en
- Keepsafe (PIN/fingerprint/AES): https://play.google.com/store/apps/details/Private_Photo_Vault_Keepsafe?id=com.kii.safe
- iLockBox (decoy vault, intruder selfie): https://apps.apple.com/us/app/private-photo-vault-ilockbox/id1064360258
- NoctaVault (decoy PIN, intruder selfie): https://apps.apple.com/us/app/noctavault-photo-vault-lock/id6760486737
- Privara (auto-lock timer options): https://privarahq.com/es-US/docs/settings-and-management
- Vaultaire (pattern-separated plausible deniability): https://vaultaire.app/features/plausible-deniability/

**Messengers**
- Signal Screen Lock: https://support.signal.org/hc/en-us/articles/360007059572-Screen-Lock
- WhatsApp chat lock: https://faq.whatsapp.com/764072925284841/?cms_platform=android
- Telegram FAQ (passcode, secret chats): https://telegram.org/faq

**Biometric APIs / key storage**
- Android — show a biometric authentication dialog: https://developer.android.com/identity/sign-in/biometric-auth
- OWASP MASTG-KNOW-0001 biometric authentication (Keystore parameters): https://mas.owasp.org/MASTG/knowledge/android/MASVS-AUTH/MASTG-KNOW-0001/
- AndroidX BiometricPrompt (lockout constants, ~30 s): https://android.googlesource.com/platform/frameworks/support/+/refs/heads/androidx-biometric-release/biometric/biometric/src/main/java/androidx/biometric/BiometricPrompt.java
- Android — CryptoObject / auth-per-use vs time-based keys: https://dev.to/charleshartmann/your-fingerprint-prompt-is-a-speed-bump-not-a-lock-android-biometrics-with-a-cryptoobject-16jc
- Android — secure sensitive activities (FLAG_SECURE): https://developer.android.com/security/fraud-prevention/activities
- Apple — protecting keys with the Secure Enclave: https://developer.apple.com/documentation/security/protecting-keys-with-the-secure-enclave
- Apple — restricting keychain item accessibility: https://developer.apple.com/documentation/security/restricting-keychain-item-accessibility
- Apple — evaluatedPolicyDomainState: https://developer.apple.com/documentation/localauthentication/lacontext/evaluatedpolicydomainstate
- iOS screenshot/capture mitigation: https://approov.io/knowledge/securing-user-level-functions-in-ios-applications
- @capgo/capacitor-native-biometric (Keystore/Keychain, error codes): https://capgo.app/docs/plugins/native-biometric/

**Decoy / friction research**
- Decoy Password Vaults: At Least As Hard As Steganography? (IFIP SEC 2017): https://iris.unitn.it/bitstream/11572/277588/1/IFIPSEC2017postprint.pdf
- SnapApp — time-constrained quick access (CHI 2016): https://www.mmi.ifi.lmu.de/pubdb/publications/pub/buschek2016chi1/buschek2016chi1.pdf
- Evaluating re-authentication strategies: https://dspacemainprd01.lib.uwaterloo.ca/server/api/core/bitstreams/06d92d75-ea1f-439f-9435-8c6950a7530e/content
- Smartphone locking behaviour field study (CHI 2019): http://library.usc.edu.ph/ACM/CHI2019/1proc/paper163.pdf
- OWASP Mobile Application Security Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Mobile_Application_Security_Cheat_Sheet.html
- Microsoft Authenticator app lock by default: https://techcommunity.microsoft.com/blog/microsoft-entra-blog/microsoft-authenticator-app-lock-now-enabled-by-default/1257368
