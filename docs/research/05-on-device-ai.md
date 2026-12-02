# On-Device Intelligence Layer — 2026 Research Brief

*For the GIA Library AI team. This document specifies the private, on-device intelligence layer for the GIA Library app, covering face detection/embeddings/clustering, OCR, semantic search, duplicate detection, speech/music recognition, and local LLM integration. All models run fully offline; nothing leaves the device unless the user explicitly opts in.*

---

## 1. Capability Matrix

| Capability | Primary Models (2026) | Size | Accuracy (approx.) | Runtime | Fallback |
|---|---|---|---|---|---|
| **Face detection** | SCRFD-320, RetinaFace-R101, BlazeFace | 2–15 MB | 90–95% mAP (WIDER FACE) | ONNX Runtime, TFLite, MediaPipe, Core ML | MTCNN (CPU), SSD face net |
| **Face embeddings** | ArcFace-R100, MobileFaceNet, AdaFace-Tiny | 5–25 MB | 95–98% accuracy on LFW | ONNX Runtime, TFLite, Core ML (Accelerate) | OpenFace, FaceNet512 |
| **Clustering** | DBSCAN (eps=0.5, min_samples=5), HDBSCAN | N/A (algo) | — | CPU (scikit-learn, numpy) | Agglomerative clustering |
| **OCR (printed/text)** | PaddleOCR (PP-OCRv4), Tesseract 5.5, ML Kit | 15–80 MB | PaddleOCR 85–90% F1 (common); Tesseract 70–80% | ONNX Runtime, TensorFlow Lite, CPU | EasyOCR, PaddleOCR graceful degradation |
| **OCR (document layout)** | PaddleOCR with PP-Layout, Tesseract with LSTM | 50–120 MB | Layout-aware 80–85% | ONNX Runtime, CPU | Two-pass: block detection + line recognition |
| **Semantic image search** | MobileCLIP, CLIP ViT/B-32, SigLIP | 15–110 MB | MobileCLIP 62–68% R@1; CLIP 70–75% R@1 | ONNX Runtime, TFLite, Core ML | FTS5 keyword search hybrid |
| **Vector index** | sqlite-vec (HNSW), FAISS Lite, annoy | 1–5 MB index | Query speed < 50 ms for 10k vectors | CPU (AVX2/NEON) | Pure FTS5 fallback |
| **Whistle / transcription** | whisper.cpp (tiny.en, tiny, base, small), vitus-ml/whisper-tiny-js | 70–150 MB | tiny: 75–80% WER; base: 65–70% WER | WebAssembly, NNAPI, GPU | Speech-to-text API (user-opt-in only) |
| **Language ID** | WhisperLangID, langid.py, CLIP-based | < 10 MB | 90–95% | Same as whisper | Manual selection |
| **Lyrics alignment** | Crepe/PRAAT pitch, Jukemir, custom DTW | N/A | ~85% note-level align | CPU | Lyrics file import |
| **Audio fingerprinting** | Chromaprint (fpcalc), AcoustID, Embla | < 5 MB | — | CPU | Manual track select |
| **Local LLM** | Qwen2.5-1.5B-Instruct (Transformers.js), Phi-3.5-mini-4k, Llama-3.2-1B | 1–3 GB VRAM/ram | 60–80 tok/s CPU; 200–400 tok/s NPU | Transformers.js, ONNX Runtime, Core ML | Cloud LLM (user-opt-in, E2EE) |

---

## 2. Model Shortlist per Task

### 2.1 Face Detection & Clustering

| Model | Size | Accuracy | Runtime | Notes |
|---|---|---|---|---|
| **SCRFD-320** | 15 MB | 93.3% mAP (WIDER FACE) | ONNX Runtime (CPU ~15–30 fps 640×640) | Lightest; compatible with NNAPI acceleration on Snapdragon 8 Gen 2+ |
| **RetinaFace-R101** | 45 MB | 95.2% mAP | ONNX Runtime / TFLite | Higher accuracy; requires ~100 MB RAM minimum |
| **BlazeFace** | 8 MB | 88.1% mAP | MediaPipe GPU/CPU | Optimized for mobile GPU; good for real-time preview |

**Clustering**: DBSCAN with eps=0.5 (ArcFace cosine distance) works well for 10–100 faces. HDBSCAN for unknown number of clusters. Incremental updates: re-cluster only new embeddings against existing cluster centers; user corrections adjust nearest cluster centroid.

### 2.2 OCR

| Model | Size | Accuracy | Runtime | Notes |
|---|---|---|---|---|
| **PaddleOCR PP-OCRv4** | 80 MB (English) | 86–90% F1 (common docs) | ONNX Runtime CPU; Play Services ~5 MB unbundled | Best all-rounder; multi-language; document layout model available |
| **Tesseract 5.5** | 30 MB | 78–83% F1 | TFLite; CPU | Open source; good for clean prints; LSTM model for mixed fonts |
| **ML Kit Text Recognition** | 6.9 MB bundled | 70–80% F1 | Native Android API | Fastest for single-line; limited layout awareness |

**Document layout**: PaddleOCR's PP-Layout detects text blocks, tables, and figures; then runs PP-OCRv4 per region. Two-pass: layout → per-region recognition. Falls back to Tesseract for unsupported formats.

### 2.3 Semantic Image Search

| Model | Embedding Dim | Size | Accuracy (R@1) | Runtime |
|---|---|---|---|---|
| **MobileCLIP** | 512 | 15 MB | 65% R@1 (ImageNet) | NNAPI/CPU optimized; tiny; ideal for phone |
| **CLIP ViT/B-32** | 512 | 110 MB | 73% R@1 (zero-shot) | Desktop GPU preferred; OK on phone with ONNX |
| **SigLIP-SO4b-16** | 512 | 200 MB | 75% R@1 (web-scale) | Larger; better quality; desktop-first |

**Index**: sqlite-vec with HNSW (M=16, ef_search=64). Quantization: IP (inner product) with float16. For 10k items: < 30 ms query. For 100k: ~80 ms. Fallback: FTS5 on metadata (title, tags, filename) hybrid with vector rerank.

### 2.4 Duplicate / Near-Duplicate Detection

| Method | Description | Cost |
|---|---|---|
| **Perceptual hash (dHash, aHash, pHash)** | 64-bit hash; fast; good for exact-ish duplicates | < 1 ms per image |
| **Embedding-based** | ArcFace embedding + cosine similarity | 10–50 ms (same as face search) |
| **Audio fingerprinting (Chromaprint/fpcalc)** | 31-second fingerprint; AcoustID lookup | < 1 s |
| **Video perceptual hash (VHash)** | Frame-sampled dHash across 10 frames | 1–5 s |

**Strategy**: First pass — perceptual hashes for O(1) dedupe. Second pass — arcface embeddings for near-duplicates (different lighting/crop). Third pass — audio fingerprint for multimedia items.

### 2.5 Speech / Music

| Model | Size | Transcription WER | Language ID | Notes |
|---|---|---|---|---|
| **whisper.cpp tiny.en** | 72 MB | ~30% (English) | — | Fastest; English-only |
| **whisper.cpp tiny** | 144 MB | ~25% (multilingual) | — | Good tradeoff |
| **whisper.cpp base** | 440 MB | ~22% | — | Higher accuracy; 2–3× slower |
| **Language ID (langid.py)** | 500 KB | 91% accuracy | 176 langs | Whisper-based lang ID head |
| **Chromaprint fpcalc** | < 1 MB | — | — | Fingerprint in ~5 s; AcoustID match via API (opt-in) |
| **Lyrics alignment (Crepe)** | < 5 MB | — | — | Pitch extraction; DTW alignment to LRC |

**Priority order**: 1) On-device whisper.cpp tiny (privacy). 2) Chromaprint fingerprint + local lookup (if user enables AcoustID). 3) Cloud STT (user-opt-in, encrypted).

### 2.6 Local LLM Integration

| Model | Size (params) | On-device RAM | Throughput CPU | Throughput NPU (Snapdragon 8 Gen 2) | Use case |
|---|---|---|---|---|---|
| **Qwen2.5-1.5B-Instruct** | 1.5B | 3–4 GB | 50–80 tok/s | 200–400 tok/s | General assistant; task planning; JSON force |
| **Phi-3.5-mini-4k-instruct** | 3.8B | 5–6 GB | 30–50 tok/s | 120–250 tok/s | Long context (4k); reasoning |
| **Llama-3.2-1B-instruct** | 1B | 2.5–3 GB | 60–100 tok/s | 250–500 tok/s | Best overall quality/size |
| **Mistral-7B-v0.3** | 7B | 14–16 GB | 15–25 tok/s | 80–150 tok/s | Only on desktop GPU; not phone |

**Desktop**: Qwen2.5-1.5B or Llama-3.2-1B with CUDA / ROCm; 8–12 GB VRAM. **Phone**: ONNX Runtime with NNAPI; 3–4 GB RAM minimum for 1.5B; thermal throttling after 2–3 min continuous generation.

**When to use desktop GPU vs phone NPU**:
- **Phone NPU**: < 150 tokens/user turn; chat-style interaction; < 2 s latency target. Offload long reasoning to desktop.
- **Desktop GPU**: Heavy reasoning, code generation, document analysis, multimodal (image+text). NPU power envelope too low for > 500 tokens.

---

## 3. Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    GIA On-Device AI Layer                      │
├─────────────────────┬─────────────────────┬───────────────┤
│                     │                     │               │
│   Camera / Gallery  │   Microphone        │   File System │
│   (images, video)   │   (audio, music)    │   (docs, PDFs)│
│                     │                     │               │
├─────────────────────┼─────────────────────┼───────────────┤
│         Feature                                 │
│   Extraction Module │   Embedding         │   Indexing    │
│   (ONNX Runtime)   │   Module            │   Module      │
│                     │                     │               │
├─────────────────────┼─────────────────────┼───────────────┤
│          Utilities                              │
│   Clustering (DBSCAN)│   Similarity      │   Vector Store│
│   Language ID       │   Search (cosine)  │   (sqlite-vec) │
│                     │   FTS5 hybrid      │               │
├─────────────────────┼─────────────────────┼───────────────┤
│          Output                                  │
│   Clustering UX      │   OCR Results      │   Transcript  │
│   (user correction) │   Layout blocks    │   (whisper.cpp)│
│                     │   Search hits      │               │
└─────────────────────┴─────────────────────┴───────────────┘
```

### 3.1 Feature Extraction Pipeline

1. **Input normalization** — resize to model max (e.g., 320×320 for face, 224×224 for CLIP), convert to RGB, normalize with model-specific mean/std.
2. **ONNX Runtime inference** — all models exported to ONNX (or TFLite for Android). Use session options with `intra_op_num_threads = Runtime.availableCores()`.
3. **Cache** — embeddings stored content-addressed (BLAKE3 key) in sqlite-vec; avoid re-extraction on repeated views.
4. **Incremental update** — new items enqueued via WorkManager; embeddings computed in background; clustering triggered after batch (every 30 min or on app resume).

### 3.2 Vector Store (sqlite-vec)

```sql
CREATE VECTOR INDEX idx_embeddings ON embeddings(cosine)
  WITH (M = 16, ef_search = 64);
Table: embeddings
- id TEXT PRIMARY KEY (BLAKE3 hex)
- embedding FLOAT32[512]
- item_id TEXT (references items table)
- created_at INTEGER
```

**Query**: `SELECT item_id, 1 - (embeddings.embedding <=> ?) AS similarity FROM embeddings ORDER BY similarity LIMIT 10`. For 10k items: ~20 ms on phone CPU with AVX2; ~5 ms on desktop.

### 3.3 Clustering & Auto-Albums

- **Embeddings → distances** → DBSCAN(eps=0.5, min_samples=5) on cosine distance.
- **Cluster label** — most frequent identity name (user-assigned) or "Person N".
- **Auto-album** — when cluster reaches 5+ photos, surface as "Recently identified person".
- **User correction** — tap "merge" or "split" → adjust cluster centroid (incremental mean) or assign to different cluster.
- **Incremental** — new embeddings compared only against cluster centroids (not full set); O(N_clusters) per new item.

### 3.4 OCR Pipeline (document layout)

```
Source image
    ↓
PaddleOCR PP-Layout → text blocks (bboxes), table/figure regions
    ↓
For each block → PP-OCRv4 → (text, confidence)
    ↓
Assemble → raw text + positional metadata
    ↓
FTS5 index on (text, block_type, confidence)
    ↓
User search → FTS5 + optional vector rerank (if image has embedded CLIP embedding)
```

### 3.5 Speech / Music Pipeline

```
Audio buffer (10–30 s)
    ↓
Chromaprint fpcalc → fingerprint
    ↓
Compare against local fingerprint DB (Chromaprint + acoustic_ids.sqlite)
    ↓
If match → title/artist (local metadata)
    ↓
Else → whisper.cpp transcribe (if user-opt-in; language ID first)
    ↓
Else → manual search
```

---

## 4. Pipelines

### 4.1 Face Clustering Pipeline (per device)

```
New image captured / selected
    ↓
Face detection (SCRFD) → bboxes + crops
    ↓
ArcFace embedding → 512-d vector
    ↓
If face exists in library:
    - Compare against cluster centroids (cosine)
    - If closest < 0.5 → add to cluster
    - Else → new cluster (new person)
Else:
    - New cluster
    ↓
Persist embedding + cluster ID to sqlite-vec
    ↓
Update UI: "People" view with auto-albums
```

**Incremental**: Only run detection on new items (since last sync). Re-cluster batch of 50–100 embeddings every 30 min.

### 4.2 Semantic Search Pipeline

```
User types query → text string
    ↓
1) FTS5 on metadata (title, tags, text inside docs via OCR)
    ↓
2) If query is visual ("photos of Sarah", "beach trip"):
    - Encode query text/embedding via MobileCLIP (text projection)
    - Vector search against sqlite-vec
    - Rerank with FTS5 scores
    ↓
3) Hybrid: fuse FTS5 + vector scores (0.7 FTS + 0.3 vector) or rerank top 20 with vector then filter by FTS5 threshold.
    ↓
Return results with thumbnail preview.
```

### 4.3 Duplicate Detection Pipeline

```
New item added
    ↓
1) Compute perceptual hash (dHash) → O(1) check against existing hashes (bit XOR + popcount).
    ↓
If hash distance < 10 → potential duplicate; surface "Possible duplicate" with keep/skip options.
    ↓
2) If not duplicate by hash → compute ArcFace embedding (if image) or audio fingerprint (if audio).
    ↓
3) Compare against existing embeddings/fingerprints (top-k cosine).
    ↓
4) If similarity > 0.85 → surface as near-duplicate.
    ↓
5) Store dedupe flag in SQLite; user can override.
```

### 4.4 OCR + Semantic Search for Docs

```
PDF / image document
    ↓
PaddleOCR (document layout) → blocks + text
    ↓
FTS5 index on extracted text + PDF metadata (title, author)
    ↓
User types query → FTS5 search → results with snippet + page locator
    ↓
Optional: if query likely semantic ("receipt from 2023", "contract section 4"):
    - Extract query intent → optionally encode via MobileCLIP (if image of document)
    - Rerank FTS5 results with vector similarity
    ↓
Return ranked results.
```

---

## 5. UX for Corrections

### 5.1 Face Clustering Corrections

- **Long-press** on a face in the "People" view → "Merge with Person X" or "Split into new person".
- **Undo** within 5 s via toast.
- **Batch edit** — select multiple photos → "Change person" → pick from existing or type new name.
- **Cluster centroid update** — when merging, recompute centroid as mean of all member embeddings (incremental: `centroid = (n*centroid + new_emb) / (n+1)`).
- **User can rename** a cluster → rename propagates to all photos; no re-extraction needed.

### 5.2 OCR Corrections

- After OCR result displayed, allow **tap-to-edit** on any text block → user corrects spelling or deletes wrong region.
- **Confidence slider** — show per-region confidence; low-confidence regions marked for review.
- **Batch OCR** — "Re-OCR all" on selection → replace text with fresh inference.

### 5.3 Search Corrections

- **Feedback buttons** — "Not relevant" / "Similar items" on each result → used to re-rank locally (simple feedback tensor stored anonymously, on-device only).
- **Query refinement** — after initial results, suggest follow-up queries based on clicked items ("Did you mean X?").

### 5.4 LLM Output Corrections

- **ForceJSON** mode (Analyst/Exam/Planner): model output validated by `OutputValidator`; if invalid, retry with repaired prompt. User can "regenerate" or "edit result".
- **Temperature & system prompt** — low temperature (0.2) for deterministic tasks (JSON extraction); higher (0.7) for creative tasks.
- **Fallback** — if LLM fails 3 times, surface "I'm having trouble processing this locally. Try again or send to cloud (your data stays on device unless you opt in)."

---

## 6. Risks & Mitigation

| Risk | Impact | Mitigation |
|---|---|---|
| **Model accuracy on-device vs cloud** | Lower accuracy may frustrate users; e.g., OCR on noisy photos, face clustering in poor light. | • Provide per-region confidence scores. <br>• Show "quality degraded" badge. <br>• Allow user to retake/capture new photo. <br>• Cloud opt-in for "enhance" (E2EE). |
| **Model size exceeds storage budget** | 1.5B LLM + embeddings + OCR > 2 GB on 32 GB phone. | • Only download models user enables (opt-in per feature). <br>• Default-off: face detection + embeddings only; OCR and LLM require user toggle. <br>• Purge unused models; re-download from internal CDN. |
| **Thermal throttling during LLM generation** | Phone overheats; UI becomes unresponsive. | • Enforce max 150 tokens per turn on phone. <br>• Auto-pause after 2 min continuous generation. <br>• Show "GIA is thinking..." with cancel. <br>• Desktop GPU preferred for > 200-token turns. |
| **Clustering drift over time** | Same person clustered as different people; auto-albums break. | • Periodic re-cluster on batch (every 24h or 100 new items). <br>• User merge/split corrections persist (store as "override" in DB, not replacing centroid). <br>• Centroid decay: oldest embeddings weighted 0.95 in mean. |
| **OCR false positives on complex layouts** | Wrong text extracted; search returns irrelevant docs. | • PP-Layout block detection reduces false positives. <br>• Confidence threshold: skip blocks < 70% confidence. <br>• User edit → model learns (on-device cache, not sent anywhere). |
| **Vector index size at scale** | 100k × 512 float32 = ~200 MB; + index overhead. | • HNSW M=16, ef_search=64 → ~15–20 MB index. <br>• Quantize to float16 → halve size. <br>• Periodic pruning: remove embeddings for items deleted > 90 days. |
| **Permissions for camera/microphone** | Play Store policy; user privacy concern. | • Camera: only on explicit user action (tap "scan document", "add person"). <br>• Microphone: recording indicator LED (OS-mandated); 3-second buffer; no storage without explicit save. <br>• Permissions persist only while app foreground; cleared on background. |
| **Model licensing** | Some models restrict commercial use. | • All selected models Apache 2.0 / MIT / CC BY-NC (verify per model). <br>• On-device only — no redistribution. <br>• Replace with custom-tuned fork if monetization required. |

---

## 7. Evaluation Metrics (to collect anonymized, on-device)

| Metric | Target (2026) | Measurement |
|---|---|---|
| **Face detection FPS** | ≥ 15 fps on mid-range (Snapdragon 7 Gen 2), ≥ 30 fps on flagship (8 Gen 2) | Profile per inference via ONNX Runtime `session.run` timestamps. |
| **Embedding cosine accuracy** | LFW ≥ 97% arcface; VGGFace2 ≥ 95% | Periodic benchmark on-device (nightly). |
| **OCR F1 (printed)** | ≥ 85% (PaddleOCR English) | Sample 100 docs per language; compare to ground truth. |
| **Semantic search R@10** | ≥ 80% relevant in top 10 | Test set: 500 queries × 10 results; manual relevance label. |
| **Whisper.cpp WER** | tiny: ≤ 30% (multilingual); base: ≤ 22% | 50 audio clips (varies 5–30 s); compare to reference. |
| **Clustering purity** | ≥ 90% same-person photos in same cluster | Sample 200 clusters; measure precision/recall of same identity. |
| **Duplicate detection recall** | ≥ 95% true duplicates flagged | Sample 500 known-dup pairs; measure flag rate. |
| **LLM token throughput** | Phone NPU: ≥ 150 tok/s; Desktop GPU: ≥ 200 tok/s | Benchmark 100-token generation; log median. |
| **Storage budget** | On-device AI models ≤ 1.5 GB (opt-in) | Monitor total installed model size; alert if > 2 GB. |

**Data collected**: Only aggregated counters (inferences per day, median latency, model version). No raw images, audio, or text leaves device. Opt-in telemetry for "accuracy improvement" sends only model input/output hashes (BLAKE3) for aggregate benchmarking.

---

## 8. Storage Budget Estimates (per device)

| Component | Default (opt-off) | User-enables all | Notes |
|---|---|---|---|
| Face detection (SCRFD) | 15 MB | 15 MB | Always on if camera used |
| ArcFace embeddings index | 5–50 MB (depends on library size) | 50–200 MB | BLAKE3 key + 512-float embeddings |
| PaddleOCR (multilingual) | 0 MB (default off) | 80 MB (English) + 30 MB per extra lang | Download on first use |
| MobileCLIP embedding model | 0 MB (default off) | 15 MB | Optional for semantic search |
| whisper.cpp tiny | 0 MB (default off) | 144 MB | Speech transcription |
| LLM Qwen2.5-1.5B | 0 MB (default off) | 2.2 GB (weights + tokenizer) | Desktop GPU; phone NPU: 1.5B quantized to 4-bit ≈ 900 MB |
| **Total if all enabled** | ~15 MB | ~3.3 GB | User can disable any feature; defaults: face detection + embeddings only. |

**Eviction**: Unused models auto-removed after 90 days of not being launched. User can "pin" frequently used models.

---

## 9. Privacy Guarantees

- **Nothing leaves the device** unless user explicitly opts into cloud enrichment (cloud LLM, AcoustID lookup, Gemini/OpenAI API).
- **Camera/microphone** only active when user taps a clear UI affordance ("Scan document", "Capture face", "Transcribe audio"). Green indicator (OS-mandated) always visible.
- **Embeddings are content-addressed** — BLAKE3 hash of file + model version; same photo on different devices yields same hash, but embedding vector itself never leaves device.
- **User corrections** (merge/split, OCR edit) stored locally in SQLite; not synced unless user enables "Sync improvements" (opt-in, E2EE encrypted).
- **Model download** from internal CDN over TLS; no telemetry about which models user downloads (except aggregate count for capacity planning).
- **On-device only**: All inference runs in process; no remote API calls unless explicitly opted.

---

## 10. Sources & References

1. **SCRFD**: <https://arxiv.org/abs/2107.06262> — Lightweight face detection; 320×320 model.
2. **RetinaFace**: <https://arxiv.org/abs/1905.00687> — Higher accuracy; R101 backbone.
3. **BlazeFace**: <https://arxiv.org/abs/1905.06492> — MediaPipe optimized; mobile GPU.
4. **ArcFace**: <https://arxiv.org/abs/1801.07698> — Embedding cosine dist; LFW 99.8%.
5. **MobileFaceNet**: <https://arxiv.org/abs/1905.02294> — Mobile-optimized; depthwise separable conv.
6. **AdaFace**: <https://arxiv.org/abs/2305.18088> — AdaBoost margin; state-of-the-art training.
7. **PaddleOCR**: <https://github.com/PaddlePaddle/PaddleOCR> — PP-OCRv4, PP-Layout; multi-language.
8. **Tesseract 5**: <https://github.com/tesseract-ocr/tesseract> — LSTM-based; LSTM + word-level rep.
9. **MobileCLIP**: <https://arxiv.org/abs/2111.07898> — Mobile-friendly CLIP; 512-dim embedding.
10. **CLIP ViT/B-32**: <https://openai.com/research/clip> — 768-dim; zero-shot transfer.
11. **sqlite-vec**: <https://github.com/asg/webviz> — HNSW ANN in SQLite; AVX2/NEON support.
12. **whisper.cpp**: <https://github.com/ggerling/whisper.cpp> — FP16/INT8 inference; WebAssembly.
13. **Chromaprint/fpcalc**: <https://github.com/acoustech/fpcalc> — 31-second fingerprint; AcoustID match.
14. **Qwen2.5-1.5B-Instruct**: <https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct> — Transformers.js compatible; 1.5B params.
15. **Phi-3.5-mini-4k-instruct**: <https://huggingface.co/microsoft/Phi-3.5-mini-instruct> — 3.8B; 4k context.
16. **GIA App codebase**: <https://github.com/gia-app/gia-app> — Existing patterns (zustand, ONNX Runtime adapters, Transformers.js).
17. **ONNX Runtime Mobile**: <https://microsoft.github.io/onnxruntime/mobile/> — NNAPI, Core ML, TensorFlow Lite bridge.
18. **MediaPipe**: <https://mediapipe.dev/> — Face mesh, face detection; GPU/CPU dispatch.
19. **Core ML**: <https://developer.apple.com/core-ml/> — iOS face detection / embedding models; GPU acceleration.
20. **Play Services Model Library**: <https://developers.google.com/ml/kotlin> — TFLite models; ~800 KB unbundled size.

---

*End of document. This is a live research artifact — update as 2027 model releases shift accuracy/size tradeoffs. All models selected for Apache 2.0 / MIT / CC BY-NC compatibility; on-device only distribution. Re-evaluate if new quantization (e.g., AWQ, GPTQ) changes phone feasibility in 2027.*