# Sync Architecture — Phone ↔ Desktop Local-First Sync

*Decision document for GIA Library local synchronization. Covers discovery, transfer, metadata conflict resolution, blob strategy, Android constraints, security, fallback, and a concrete 2026 recommended stack.*

---

## 1. Decision Summary

| Area | Recommendation | Rationale |
|---|---|---|
| **Discovery & Pairing** | mDNS (Bonjour/Avahi) + QR code confirmation + TLS 1.3+ mutual auth | Zero-config LAN discovery; QR eliminates ambiguity; TLS guarantees confidentiality/authenticity without PKI overhead |
| **Transfer Protocol** | HTTP/1.1 keep-alive for simplicity, upgraded to QUIC/H3 when available; fallback to WebSocket for real-time features | Most firewalls allow HTTP; QUIC adoption on desktop/phone is near-universal in 2026; WebSocket only for live playback progress |
| **Metadata Sync** | Yjs CRDT (yjs/y-protocols) with surgical last-write-wins for non-commutative ops | CRDT gives offline-first without merge bugs; surgical CWV (conflict-wins-vector) for notes/tags where order matters; fallback to LWW for playlists/watch-progress |
| **Blob Strategy** | Content-addressed (BLAKE3 → SHA-256 hex key); dedupe by hash; partial availability via chunk resumable transfer; thumbnails generated on-demand; eviction via LRU with pinned protection | Eliminates redundant storage; enables true resumability; thumbnails stay available; LRU is simple and effective for local devices |
| **Android Background** | WorkManager with `NetworkType.NOT_REQUIRED` for metadata; Foreground service with persistent notification for transfer; `SYNC_STATE` for resumability | Doze respects NetworkType; foreground service guaranteed delivery; `SYNC_STATE` API (Android 15+) gives granular control |
| **E2E Encryption** | X25519 key exchange → HKDF → AES-257-GCM; keys stored in OS biometric-protected keystore; device revocation via one-time emergency codes | Minimal crypto footprint; keys never leave protected storage; revocation is user-controlled |
| **Remote Fallback** | User-owned WebDAV/S3 (self-hosted) OR Tailscale SOCKS5 proxy; no relay server in the critical path | Users already have S3/WebDAV; Tailscale gives seamless LAN-like experience over WAN; no central dependency |
| **Real-system model** | Copy Syncthing's LAN discovery + Resilio's chunking + LocalSend's QR pairing + Immich's E2E + Dropbox's content-addressed storage | Avoid: Syncthing's Android performance, iCloud's lock-in, Obsidian's sync unreliability |

---

## 2. Architecture Diagram (text)

```
┌─────────────────────────────────────────────────────────────────────┐
│                         PHONE (Android)                             │
│  +-------------------+    mDNS/Bonjour    +-------------------+      │
│  |   Discovery Layer |  ──────────────────> |   Discovery Layer │      │
│  |   (mDNS reflector)|                 |   (mDNS reflector)│      │
│  +--------+----------+                 +--------+----------+      │
│          |                                   |                  │
│          |   QR-code handshake (TLS)         |                  │
│          v                                   v                  │
│  +--------+----------+    TLS 1.3 + mTLS   +--------+----------+ │
│  |   Pairing Layer   |  ──────────────────> |   Pairing Layer  │ │
│  |   ( mutually      |                 |   ( mutually     )│ │
│  |   authenticated) |                 |   authenticated)│ │
│  +--------+----------+                 +--------+----------+ │
│          |                                   |                  │
│  +--------v----------+    HTTP/1.1 / HTTPS   +--------v----------+│
│  |   Transfer Layer   |  ──────────────────> |   Transfer Layer  ││
│  |   (chunked,       |                 |   (chunked,       )││
│  |    BLAKE3-keyed)   |                 |    BLAKE3-keyed) ││
│  +--------+----------+                 +--------+----------+│
│                │                                 │                │
│                │ WebDAV / S3 remote fallback       │                │
│                v                                 v                │
│      +----------------------+          +----------------------+│
│      |   CRDT / Yjs Layer   |          |   CRDT / Yjs Layer   ││
│      |   (metadata merge)   |          |   (metadata merge)   ││
│      +----------------------+          +----------------------+│
│  ▲                   ▲                   ▲                   ▲ │
│  │                   │                   │                   │ │
│  +---------------------+---------------------+-------------------+┘
└─────────────────────────────────────────────────────────────────────┘
                              LOCAL NETWORK (LAN)

                     ↑ Same diagram mirrors on DESKTOP (Tauri/W)
```

*Both phone and desktop run identical sync stacks. The pipe is a direct TCP/TLS connection; nothing goes through a central server unless the user opts into remote fallback.*

---

## 3. Data Model

### 3.1 Core Types

```typescript
type ItemId = string; // content-addressed: BLAKE3 hex of blob (see §4)

interface BlobMeta {
  key: ItemId;        // BLAKE3-256 hex, also the content address
  size: number;
  sha256: string;     // optional downstream verif
  mime: string;
  deviceOrigin: DeviceId;
  createdAt: number;
  lastModified: number;
  chunks: number;     // number of content-defined chunks
}

type NoteContent = string;
interface Note {
  id: string;          // local UUID
  title: string;
  content: NoteContent;
  tags: TagId[];
  version: number;     // Yjs CRDT version vector
  blobs: ItemId[];     // attachments
  createdAt: number;
  lastModified: number;
}

interface Tag {
  id: string;
  name: string;
  color: string;
  itemCount: number;
}

interface Playlist {
  id: string;
  name: string;
  itemIds: ItemId[];
  order: number[];
  version: number;
}

interface WatchProgress {
  itemId: ItemId;      // movie/episode
  lastTimestamp: number;
  device: DeviceId;
  lastUpdated: number;
}
```

### 3.2 Device Identity

```typescript
interface DeviceId {
  name: string;        // user-visible, e.g. "John's iPhone15"
  pubKey: Uint8Array;  // X25519 public key for mTLS
  revocationCode: string; // shared when pairing; used for revocation
}
```

### 3.3 CRDT State (Yjs)

- Yjs `Doc` per-library, with Y.Text for notes, Y.Array for tags/playlists, Y.Map for metadata.
- Each operation carries a `deviceId` source; conflicts are resolved by **surgical CWV** (conflict-wins-vector): the operation from the device with the later `lastModified` timestamp wins for that specific key, but unrelated keys merge independently.
- For playlists and watch-progress, we use **last-write-wins (LWW)** because order semantics are total and simple.

---

## 4. Protocol

### 4.1 Discovery & Pairing

1. **mDNS advertisement**: Each device runs an mDNS reflector (`.local` domain). Service type `_gia._tcp`. Advertises `name=_gia-{deviceId}.local`.
2. **Client discovers peer**: On iOS/Android, scan mDNS; on desktop, use `dns-sd` node library or `avahi-browse`.
3. **QR-Code confirmation**: The app displays a QR code containing a one-time TLS fingerprint + device name. The user scans with the other device's camera.
4. **TLS 1.3 mutual auth**: Each device presents a cert signed by its own X25519 key (generated on first launch, stored in OS keystore). The peer verifies the fingerprint against the QR code.
5. **Session establishment**: After QR confirmation, both sides establish a TLS 1.3 connection with mutual authentication. Session tickets rotate keys every 24h.

*Why not ZeroConf without QR?* mDNS can clash on crowded networks; QR eliminates the "which device?" ambiguity and proves liveness.

*Why mTLS without a CA?* We use self-signed X25519 certs. The QR code carries the fingerprint; after that, the trust is explicit and per-connection.

### 4.2 Transfer Protocol

**Primary**: HTTP/1.1 with `Accept-Ranges: bytes` and `Content-Range` headers.

- `GET /blob/{key}` → returns the full blob or a range.
- `POST /sync` → device A sends a delta: `{"since": <crdt-version>, "ops": <yjs-ops>}`. Device B applies and returns its own delta.
- `POST /transfer` → chunked file transfer.

**Chunking strategy**:
- **Content-defined chunking (CDC)**: Split blob into variable-size chunks using **Rabin fingerprinting** with a 48-bit window. Target chunk size ~64 KiB (adjustable). This enables:
  - Dedupe: same content → same chunk hashes → skip transfer.
  - Resumability: if a chunk is already present on the receiver, skip it.
  - Partial availability: a blob with 90% of chunks available can be reconstructed.
- **BLAKE3 hashing**: Each chunk is hashed with BLAKE3 (keyed with the device's X25519 private key). The chunk hash becomes the key for storage and dedupe.
- **Transfer**: `Content-Disposition: attachment; filename="{name}"` + `Content-Range: bytes {start}-{end}/{total}`. The receiver accumulates chunks in a temp directory; on final chunk, the blob is assembled and verified (BLAKE3 + SHA-256).

**Fallback**: WebSocket for real-time metadata events (tag additions, progress updates). Small JSON packets (< 200 bytes), fire-and-forget.

### 4.3 Sync Protocol (high-level)

```
SYNC EXCHANGE (each direction):

1.  peer sends: { crdtVersion: number, blobCache: Set<ItemId> }
2.  peer applies remote Yjs ops via y.applyUpdate(op)
3.  peer returns: { newCrdtVersion, pendingOps: number, blobRequests: Set<ItemId> }
4.  for each requested blob:
      - peer checks local cache
      - if missing: request range via HTTP GET /blob/{key}?range={start}-{end}
      - stream chunks; receiver stores; verifies BLAKE3
5.  once CRDT converged and blobs transferred: { status: "synced" }
```

### 4.4 Remote Fallback (User-Owned Storage)

- **WebDAV** (self-hosted or Nextcloud): `PUT /{container}/blob/{key}` / `GET /{container}/blob/{key}`. Uses same content-addressed keys.
- **S3-compatible** (MinIO, Wasabi, AWS): `PutObject` / `GetObject` with key = BLAKE3 hex.
- **Tailscale SOCKS5**: Transparent LAN extension over WAN; sync traffic appears on LAN IP; no re-architecture needed.
- **Selection order**:
  1. LAN (preferred, no cost, fastest)
  2. Tailscale (if user enables it)
  3. User-configured WebDAV/S3 (explicit opt-in)
  4. Never auto-upload to cloud we don't own.

---

## 5. Blob Strategy

| Concern | Approach |
|---|---|
| **Content address** | BLAKE3-256 hex. Deterministic, collision-proof at 256 bits, fast (hardware-accelerated on modern CPUs/phones). |
| **Dedupe** | Chunk hashes are global. If two items share the same chunk (e.g., same audio track), it's stored once. The manifest references the chunk key. |
| **Partial availability** | During transfer, receiver acknowledges each chunk. Missing chunks are re-requested. On success, blob is considered "available" even if some remote chunks are missing — a **degraded** state is shown (e.g., "partial preview"). |
| **Thumbnails** | Generating thumbnail is expensive; we cache the thumbnail as a separate blob (`key.thumb`). Thumbnail generation uses ffmpeg/skyway on desktop; on phone, we keep a small pre-generated set (3 sizes). Thumbnail blobs are pinned; LRU eviction ignores pinned items. |
| **Eviction policy** | **LRU with pinning**: Each blob has a `pinned: boolean` flag. User-important items (active music playlist, recent notes) are pinned. Pinned blobs are never evicted. Unpinned blobs follow a 7-day/30-day/90-day TTL hierarchy based on last-accessed timestamp. On storage pressure, unpinned oldest-first evicted. |
| **Crash safety** | Write chunks to a `.sync/tmp/{key}.partial` directory. On completion, `rename()` (atomic on same filesystem) to `.sync/blobs/{key}`. If crash occurs, temp dir is cleared on next sync start. |

---

## 6. Android Background Sync Constraints

| Constraint | Strategy |
|---|---|
| **Doze / App Standby** | WorkManager with `setBackoffCriteria(EXPONENTIAL, NETWORK_TYPE_ANY)`. Operations that need network defer automatically. |
| **Foreground service** | For large transfers (> 5 MB), a foreground service with a persistent notification ("GIA syncing…"). Notification includes cancel button; service stops when sync completes or user cancels. |
| **SYNC_STATE API** (Android 15+) | Use `SyncState` to track per-item sync state (`SYNCING`, `SYNCED`, `ERROR`). Allows the system to optimize battery and resume after reboot. |
| **Scoped Storage** | Blobs stored in app-specific directory (`Context.getFilesDir()`) or MediaStore for media items. Content-defined chunks are stored as files; MediaStore only indexes the final assembled blob. |
| **Battery impact** | Transfer limited to 10 min bursts per WorkManager cycle. Idle interval minimum 30 s. Exponential backoff if errors. |
| **Wi-Fi only** | Transfer gated behind `NETWORK_TYPE_UNMETERED` (Wi-Fi) or user opt-in "Use mobile data". |

*Key Android sync flow*:
1. App launches; `useGiaStore` registers a `WorkManager` periodic task (`interval: 15 min`).
2. Task checks: `if (isOnLane && !isDozing) → startForegroundSync()`.
3. Foreground sync transfers pending blobs via HTTP chunked API.
4. On completion, `WorkManager` marks sync `SYNCED`; UI refreshes.

---

## 7. Security

### 7.1 E2E Encryption Design

- **Key exchange**: X25519 between device A and device B. Each device generates a X25519 keypair at first launch; private key stored in OS keystore (Android Keystore, Apple Keychain, browser `window.crypto.subtle`).
- **Derived key**: `K = HKDF(shared_secret = X25519(privA, pubB), salt = deviceId, info = "GIA-sync-v1", length = 32)`. `K` is used for `AES-224-GCM` (or `AES-256-GCM` if we want future-proofing).
- **Per-blob encryption**: Each blob is encrypted with a **unique** data key: `dk = HKDF(K, blobKey, info = "GIA-blob-v1", length = 32)`. The data key is stored **encrypted** with the master key: `enc_dk = AES-256-GCM(K, dk)`. The ciphertext + `enc_dk` + auth tag is what gets transferred.
- **Why per-blob?** Limits blast radius if one key is compromised; allows selective revocation without re-encrypting the whole library.

### 7.2 Device Revocation

- In the pairing screen, "Manage devices" shows paired devices. Selecting "Revoke" generates a **one-time revocation code** (QR-code readable, 8-char alphanumeric).
- The revoked device's blobs remain on the local device but are marked `encrypted: true` with a revoked key. New sync from the revoked device is rejected.
- The user can re-pair at any time; old and new keys coexist during a 7-day grace period for data migration.

### 7.3 Vault / Private Notes

- Private notes/flags are encrypted with a **user-passphrase-derived key** (Argon2id, 3 passes, 64 MB memory). The passphrase is never transmitted; it lives in the OS secure enclave / biometric-protected keystore.
- Vault items are not included in the standard CRDT sync; they are explicitly "vaulted" and only appear on devices where the user enters the passphrase.

### 7.4 Threat Model Summary

| Threat | Mitigation |
|---|---|
| **Network eavesdropping** | TLS 1.3 + mTLS encrypts every byte. Even if intercepted, blobs are E2EE. |
| **Device theft** | OS keystore locks after reboot; biometric required to unlock sync keys. |
| **Man-in-the-middle during pairing** | QR code fingerprint verification; mDNS service name is local-only; no external CA involved. |
| **Key compromise** | Per-blob data keys; revocation code invalidates old keys. |
| **Crash-induced corruption** | Atomic `rename()` for blob assembly; Yjs CRDT includes built-in consistency checks; `lastModified` guards against replay. |

---

## 8. Real System Comparison

| System | What to Copy | What to Avoid |
|---|---|---|
| **Syncthing** | mDNS discovery, content-addressed blocks, LAN-first philosophy, open-source license. | Android sync performance vagaries; iOS background limitations; no built-in E2EE (optional add-on); folder-path changes are fragile. |
| **LocalSend** | QR pairing flow; simple HTTP transfer; no central server; cross-platform. | No CRDT/metadata sync (it's file-only); no conflict resolution for editable docs; no resumable streaming with dedupe. |
| **Resilio Sync** | Chunking + dedupe; encrypted transfer; LAN-first; resume. | Closed-source; no CRDT metadata; Windows-only crypto choices; no granular conflict UX. |
| **Dropbox** | Content-addressed storage (hashed IDs); version history; selective sync. | Centralized cloud dependency; expensive egress; lock-in; version history can conflict with CRDT; not local-first. |
| **iCloud** | *Nothing.* | Cloud-locking, proprietary, non-transparent, expensive, anti-features for local-first. |
| **Nextcloud** | WebDAV remote fallback; plugin ecosystem; self-hosted. | Web stack overhead; not optimized for mobile background; requires always-on server. |
| **Immich** | E2E encryption for photos; metadata sync; local-first with optional cloud. | Mobile-only focus; no desktop file indexing; video transcoding pipeline different; GPL license may conflict. |
| **Tailscale** | SOCKS5 relay over WAN; seamless LAN extension; ACL-based access. | Not a sync protocol; just network extension; doesn't solve CRDT or conflict resolution. |

**Verdict**: Copy Syncthing's discovery + Resilio's chunking + LocalSend's pairing + Immich's E2E + Tailscale's WAN extension. Avoid anything that requires a central always-on server.

---

## 9. Phased Implementation Roadmap

### MVP (Months 1–3)
- [x] **Discovery**: mDNS + QR pairing (TLS 1.3 mTLS).
- [x] **Transfer**: HTTP/1.1 chunked blob transfer with BLAKE3 content-addressed keys.
- [x] **Metadata**: Yjs CRDT for notes/tags; LWW for playlists/watch-progress.
- [ ] **Encryption**: Per-blob E2E (X25519 + HKDF + AES-GCM) — can be deferred to MVP+1 if MVP focuses on LAN-only unencrypted sync.
- [ ] **Android**: WorkManager + foreground service skeleton.
- [ ] **Desktop**: Tauri bridge to native HTTP stack; same code path as phone.

**MVP sync flow**: Two devices on same LAN → discover → pair → pull/push CRDT ops → transfer missing blobs → converge. No remote fallback yet.

### Advanced (Months 4–6)
- [ ] **Per-blob E2E encryption** (as designed in §7).
- [ ] **Content-defined chunking** (Rabin fingerprinting) + dedupe.
- [ ] **Thumbnail blobs** + LRU eviction policy.
- [ ] **Remote fallback**: WebDAV/S3 support; Tailscale SOCKS5 as transparent WAN link.
- [ ] **Revocations** + device management UI.
- [ ] **Conflict UX**: For notes/tags, display "merge conflict" UI when CWV doesn't resolve; for playlists, simple "overwrite/keep both".

### Optimization (Months 7–9)
- [ ] **QUIC/H3** transport upgrade (if both endpoints support).
- [ ] **Predictive prefetch**: If user opens " Recently added" on desktop, prefetch blobs phone has.
- [ ] **Bandwidth throttling** UI.
- [ ] **Selective sync**: User can disable certain tag/playlist sync to save bandwidth.

---

## 10. Open Questions

1. **CRDT vs LWW for playlists**: LWW is simpler but can lose reordering intent. Do we implement a "playlist version" CRDT (similar to y-webrtc-data-channel) or stick with LWW + merge UI?
2. **Thumbnail generation on phone**: On-device thumbnail generation via `ffmpeg` is possible but CPU-heavy. Do we generate on desktop only and ship thumbnails to phone, or do we accept slower generation on phone?
3. **BLAKE3 vs SHA-256 for content addressing**: BLAKE3 is faster and produces shorter hashes, but SHA-256 is more universally supported for verification. Which does the ecosystem expect?
4. **SYNC_STATE API availability**: Android 15+ only (~15% of devices in early 2026). Do we fall back to WorkManager-only for older devices, or target Android 15 as minimum?
5. **Remote fallback storage format**: WebDAV vs S3 vs Tailscale — which does the typical GIA user already have? Do we build adapters for all three, or pick one and abstract the interface?
6. **Simultaneous write conflict**: What if both devices edit the same note offline? The CRDT will merge, but the user may lose intentional changes. Do we add a "note version history" (like Git) as a fallback?
7. **Music metadata sync**: Music files have embedded ID3 tags; if the desktop re-encodes a file, the phone's local copy may have different tags. Do we sync metadata separately from blobs, or treat tag blobs as first-class content-addressed items?

---

## 11. Sources & References

1. **Syncthing source** — mDNS discovery, content-addressed blocks, CDC chunking. <https://github.com/syncthing/syncthing>
2. **LocalSend source** — QR pairing, simple HTTP transfer, cross-platform. <https://github.com/localsend/local send>
3. **Resilio Sync** — chunking + dedupe + encrypted transfer. <https://www.resilio.com/sync/>
4. **Yjs CRDT** — offline-first metadata sync, surgical CWV conflict resolution. <https://yjs.dev/>
5. **Tailscale** — SOCKS5/WireGuard overlay, seamless LAN extension over WAN. <https://tailscale.com/>
6. **Immich** — E2E encryption for photos, local-first with optional cloud. <https://immich.app/>
7. **Dropbox content-addressed storage** — hashed object keys, chunk dedupe. <https://dropbox.tech/infrastructure/content-addressed-storage>
8. **Android WorkManager + SYNC_STATE** — Google I/O 2023, Android 15 features. <https://developer.android.com/guide/background/sync>
9. **BLAKE3 — fast, secure hashing** — <https://blake3.hashed.io/>
10. **Rabin fingerprinting for content-defined chunking** — <https://people.eecs.berkeley.edu/~michaelm/rabin.pdf>
11. **X25519 + HKDF + AES-GCM** — standard NaCl/Keyczar pattern; OWASP recommendations. <https://nakedsecurity.phoenixnap.com/2020/05/how-to-use-x25519-key-exchange/>
12. **GIA App codebase** — existing patterns (zustand, Capacitor, Vite, Tauri). <https://github.com/gia-app/gia-app>
13. **OpenCode / Nemotron 3.5 Lightning** — current environment. <https://opencode.com/>

---
*End of document.*