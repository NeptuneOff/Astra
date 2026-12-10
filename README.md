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

## Validated reference baseline

Push CI for 0fc7107 succeeded: https://github.com/NeptuneOff/Astra/actions/runs/48558896621.

- Float64 SoA packet validation, direct softened gravity and cubic spline density.
- Gravity-only KDK with orbital conservation and convergence regression.
- SPH cold/thermal pressure, Balsara viscosity, adaptive CFL/KDK and energy diagnostics.
- Three-particle web-derived geometry and hydrodynamic fixtures.

The reference is O(N²), with fixed smoothing lengths. Long-duration hydrodynamic conservation, chemistry, external bodies, refinement, scene/save compatibility, SDL3/Vulkan and packaging remain outstanding. No playable desktop build or measured performance improvement yet.

See [migration roadmap](NATIVE-ROADMAP.md).
