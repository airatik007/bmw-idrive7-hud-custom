# Changes

## App 0.1.5 / service 0.2.4 — 2026-12-13

- Correct the right arrow translation sign. Match CPU triangles and GLSL;
  use the actual rounded arrow extent twice plus a positive gap (the previous 1.65× size overlapped shafts).
- Paired defaults X=500 in both app and service, migrate the old app setting once,
  clamp paired geometry to the right canvas region, make width control adjust the gap.
- Add missing VehicleInformation proxy generation, optional per-field fallback,
  DataPowerTrain2 decoder, raw gearbox logging and recording headers.
- Reject fractional, unknown and ambiguous enum values; never guess a gear from rpm/speed.
- Replace incorrect P/N/R glyph approximations and reversed D10 with 5×7 glyphs.
- Separate gear height in Sport, write gear uniforms before showing the layer.
- Fix app boolean setting type, restore missing build kit, remove nonexistent catalog icon reference.
- Add an iDrive master switch (off by default), service/gear status and settings reload at app launch.
  The master switch also disables legacy test_pattern overlays. Reset turns it off.
- Cancel a manual arrow preview if the car begins moving or loses its speed signal.
- Align service runtime/package versions; retain component identities and existing indicator/log controls.
- Document Store branch builds, old-source ID collisions and first installation reboot.
- Add Node 8 unit/integration tests, synthetic-SDK packaging test, actual Mesa EGL shader pixel tests.

Not yet verified: real donor SDK build on MGU, Store installation/update, car-specific enum
catalog, live subscriptions, projection optics, simultaneous layers on the car, preservation
of stock speed layout. The current renderer's ID7 HUD slot can shift stock speed; no fix for
that native layout behavior is claimed. This remains a test candidate, not an accepted car release.
