# ASTRA Native

Clean C++23 migration branch. Web reference: `3ee384077ab721b378f24f050be5abbfefd1b0d6` on main. No web files are removed from main.

## Build

```sh
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release
ctest --test-dir build -C Release --output-on-failure
```

## Migration gates

- Inventory reference equations, scenes, save schemas, UI and tests before porting.
- Port Float64 SoA CPU reference, then compare fixed simulated duration and conservation against web fixtures.
- Port chemistry, materials, collisions, gravity and diagnostics without changing equations.
- Add SDL3/Vulkan desktop rendering and customized UI; keep rendering independent of physics.
- Add SIMD, deterministic threading and optional GPU backends only after parity tests.
- Validate save compatibility, all scenarios and Windows/Linux packaging before Steamworks integration.

Current state: build scaffold only; no physical engine or playable desktop application yet. No performance claims.
