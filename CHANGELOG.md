# Changelog

## 1.0.0

- First release.
- Storage reads fall back to the pre-rename `localStorage` key (`lumio-gradewhat-v1`) and migrate it forward to `valedex-v1` on first read, so an existing user keeps their courses after the rename.
