# ASTRA — Optimization plan

Baseline: v0.46.0, d2d272e8d89a2c2184dc4ceb62533e72d76889f8. Goal: improve physical simulation throughput without lowering resolution, changing physical parameters, or hiding numerical drift. Keep SPH-only gameplay and Float64 CPU reference. Maintain save compatibility.

## Work queue
- [ ] P1: hot-loop caches, buffer pools and allocation profiling (first patch: thermal sound coefficient cache and exact occupied-cell compaction; PR pending CI).
- [ ] P1: benchmark fixed simulated duration; report simulated seconds per real second, memory, p95/p99, energy, angular momentum, mass; compare against baseline on identical initial states.
- [ ] P1: hierarchical GPU timestep reduction; verify exact minima and all stages.
- [ ] P1: diagnostics, chemistry cache reuse, visual grid spatial index and rendering optimizations; preserve reaction order and fixed simulated-time schedule.
- [ ] P2: typed SoA Float64 CPU, stable particle IDs, pools and linear spatial tree; compatibility tests and deterministic reference comparison.
- [ ] P3: WASM SIMD Float64, deterministic multicore reduction, fallback when cross-origin isolation unavailable.
- [ ] P4: GPU resident state, coordinate precision and checkpoints, asynchronous readback, shared WebGPU render pipeline, independent visual interpolation.
- [ ] P5: exact multi-resolution neighbor search; conservative hierarchical gravity with accuracy gates; experimental multi-rate integration only if conservation/convergence demonstrated.
- [ ] P6: scale above 65,536 only after measured resource use and physical convergence; target populations are aspirational.

## Gates
Run node test.js and browser-test.cjs, compare baseline on identical seeds, fixed simulated time, circular/elliptical orbits, hydrostatic balance, impact and lunar disk, tides, chemistry, mixed smoothing lengths, long runs and CPU/GPU agreement. Never weaken CFL, softening, material constants, conservation criteria or neighbor support to gain performance. Don't merge failed or unverified risky changes. Report verified metrics only; keep reference backend. Check existing open optimization PRs first and resolve or merge only after required tests pass.

## Progress log
- First batch: CPU caches velocity-independent thermal sound term once per force evaluation and reuses already computed sound speed in shear limiter; GPU compact list retains ascending cell order, skips empty cells without changing occupied-cell gravity formula. Local V8 comparison: exact identical CPU state and timestep after five steps for 128, 512, 1024 mixed warm particles. WGSL hardware execution and full CI not yet verified. No speedup claimed.
