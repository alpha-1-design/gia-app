# Third-party notices

This file lists bundled third-party material that carries license terms users and redistributors should know about. It is not exhaustive. Dependency licenses are declared in `package-lock.json` and the Gradle build.

## Wake word models (openWakeWord)

| File | Role | License |
|------|------|---------|
| `android/app/src/main/assets/wakeword/melspectrogram.onnx`, `embedding_model.onnx` | shared audio feature extractor | Apache 2.0 |
| `android/app/src/main/assets/wakeword/hey_jarvis_v0.1.onnx` | "Hey Jarvis" classifier | CC BY-NC-SA 4.0 (non-commercial) |

Source: https://github.com/dscripka/openWakeWord/releases/tag/v0.5.1

The pre-trained classifiers are non-commercial because of their training data. If GIA is ever monetized, replace `hey_jarvis_v0.1.onnx` with a classifier trained by the project. `docs/wake-word.md` explains how, and no code changes are needed.

## Terminal runtime

See `android/app/src/main/jniLibs/THIRD_PARTY_LICENSES.md`.
