# ESP-IDF firmware platform · project notes (Meridian firmware)

- **Retrieved:** 2026-12-21 · **Version pinned:** ESP-IDF **v5.4.5** (`firmware/.idf-version`, devcontainer image `espressif/idf:v5.4.5`) for ESP32-S3 (N16R8).
- **Source:** `upstream-esp32s3-index.html` ←
  <https://docs.espressif.com/projects/esp-idf/en/v5.4.5/esp32s3/index.html>
  SHA-256 `427681C283D55F5FDDE6832A7689EE0C6E7BB17F837741665B9AB09AD8B7892E`
  (verbatim official HTML entry page for the pinned version/target.)

## How Meridian uses it

- `firmware/` is a CMake/ESP-IDF C/C++17 project: shared indicator component (`components/`), separate network + strategy/UI tasks pinned to cores, task-watchdog enrolment, board/Kconfig profiles (`sdkconfig.defaults`), host-side unit tests (`firmware/tests`, CMake/CTest).
- Current state (per `firmware/README.md`): bring-up/bench builds — display/LED production paths disabled pending board qualification, Wi-Fi trading + authenticated WS transport + device commands **not yet enabled** (signature/replay contract open). So today ESP-IDF is a build/platform dependency, not a live network client.
- Host numerical flags are shared with the Rust TA component (`meridian-ta-sys`/cxx) — firmware changes can affect indicator parity; budgets (IRAM effectively full on the measured build) are in the firmware README.

## Notes / gaps

- Version pins must move together (`.idf-version`, devcontainer, docs URL above) via ADR — see firmware README.
- No managed-component registry deps found (`idf_component.yml` absent); components are in-tree under `firmware/components/`.
- Flashing is owner-operated via WSL2 + usbipd (README) — credentials never on the flash command line.
