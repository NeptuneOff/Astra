# ASTRA — Optimization plan

Baseline: v0.46.0, d2d272e8d89a2c2184dc4ceb62533e72d76889f8. Goal: improve physical simulation throughput without lowering resolution, changing physical parameters, or hiding numerical drift. Keep SPH-only gameplay and Float64 CPU reference. Maintain save compatibility.

## Work queue
- [ ] P1: hot-loop caches, buffer pools and allocation profiling (first patch merged: thermal sound coefficient cache and exact occupied-cell compaction; remaining buffer pools).
- [ ] P1: benchmark fixed simulated duration (implementation merged in batch 2; measured runs pending); report simulated seconds per real second, memory, p95/p99, energy, angular momentum, mass; compare against baseline on identical initial states.
- [x] P1: hierarchical GPU timestep reduction; serial reference retained, browser CI passed (hardware GPU performance not established).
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

- Batch 1 merged via PR #11, a088dbc89cf61ec50a8dc7e3fbf36dbe1170f8f2; Node and browser CI passed (run 48013324197). Hardware GPU execution not established.
- Batch 2: skip chemistry tree when either reactant family is inactive; reuse freshly built tree for density without reordering pairs, direct two-rule lookup. V8 comparison across 128/256/512/1024 particles, warm and cold, four calls each: identical reports and snapshots. Benchmark now supports --seconds=30 --max-steps=10000, throughput, sampled process memory, p95/p99, mass and angular momentum. State comparisons only at matching simulated time. CI and actual benchmark runs pending.

- Batch 2 merged via PR #12 (62d293427dc55a6a898c8adf7a793e3c5325a9d1), CI passed run 48015014308.
- Batch 3: seven named Float64 CPU scratch buffers for non-escaping pressure/thermal and shear/timestep temporaries. Exact V8 comparison across impact/sulfide scenes, 128/256/512/1024 particles, five steps; resize and result isolation verified. GPU hierarchical timestep uses exact minima over blocks, scratch tail of existing links, auto at n>=1024; serial path retained, browser comparison added. CI pending, no speedup claimed. Next: benchmark actual throughput and remaining pools.

- Batch 3 merged via PR #13, 4c841c16a7bc1daafe0dcd73a9e38dc50fe56217; CI passed run 48015366909.
- Batch 4: compact-support visual warp indexed by screen tiles in original summation order; exact Float32 mesh vertices in 72 comparisons across 16–4096 particles, camera angles, zoom and rendering quality. WebGPU buffers allocated by power-of-two capacity, preserving current population offsets; mapped readback consumed synchronously without an extra full copy. Added fresh-vs-reused GPU resizing browser test. CI and timing measurements pending. No change to physical equations.

- Batch 4 CI run 48015900054: Node tests passed; browser failed because the new resize fixture requested 64 particles while native scenes require >=128. Corrected fixture to 128,257,128,200; physical acceptance criteria unchanged. Rerun pending.

- Batch 4 merged via PR #14, 49069fc10ad27b2715edc008a37cd93556e917bb; corrected fixture CI passed run 48016316469.
- Batch 5: pair-cache indices moved from Float64 to Uint32, geometric values and kernels remain Float64, same traversal/cap and overflow fallback. 48 to 40 bytes per allocated pair (-16.67%, up to 9.16 MiB saved at the 1.2M pair cap, excluding kernels). Exact baseline comparison of snapshots, timesteps and clusters after five steps across impact, sulfide and moon at 128/256/512/1024 particles, and exact dense fallback density at 319600 pairs. CI and timing measurements pending. This is a preparatory typed-storage change, not full particle SoA.

- Batch 5 merged via PR #15 f4045618bd99bbef7932b8d977c36fe239cce01d; CI passed run 48016666468.
- Cumulative CPU microbenchmark against v0.46.0, V8 sandbox clock (millisecond precision), median 3 alternating runs, 8 steps, identical initial state: impact 512 228→237 ms, impact 2048 1139→1133 ms, moon 512 211→208 ms, moon 2048 1011→995 ms. All states and simulated durations exact. No meaningful speedup established; not representative of hardware/browser; larger fixed-duration Node benchmarks remain pending.
- Batch 6: reusable Float64 gravity attribute columns scoped to geometry cache, shared across theta switches, refresh after invalidation; subset gravity stays independent. Exact baseline comparisons at 128/512/1024 across impact/sulfide/moon, five steps with both theta values; resize checked. Full particle SoA still pending. CI pending.

- Batch 6 merged via PR #16 32c5b73dc8b5890736b77cd4673832e166b50649; CI passed run 48017412119.
- Batch 7: stable quadrant partition into one Uint32 particle-index arena and one build scratch arena; leaves are views into the same allocation. Preserves original within-node order, tree topology, pair traversal and all Float64 calculations. V8 comparison across impact, sulfide, moon and tide, 128/257/1024 particles, four steps with theta 0/.45: exact gravity statistics, acceleration, density, pair IDs, state, time and clusters. Dense 800-particle overflow case exact. Added structural tests; full CI and actual timing pending. Nodes themselves remain objects; flatten node metadata and traversal next.

- Batch 7 merged via PR #17, 1d12e9ab7e75e783df9b5445d939a2dad42934cf; CI passed run 48017800056.
- Batch 8: flat typed node arena, Float64 metadata and force accumulators, integer topology, integer-index traversal, stable ordering. Compatibility view lazy; full particle SoA still pending. Twelve exact V8 comparisons, 3 steps with both theta values across impact/sulfide/moon/tide at 128/257/1024; exact dense overflow. Added topology and replay tests. CI and timing pending.

- Batch 8 merged via PR #18, 3532f8c37fc08e66218dbcc30ec88e8386458391; CI passed run 48018256429. V8 microbenchmark vs pre-flat tree, median 3 alternating runs, 6 steps: impact 512 201→207 ms; impact 2048 1049→1100; moon 512 201→194; moon 2048 1003→1029. Exact states; no speedup established, some small preliminary slowdowns. Keep as architectural preparation pending representative measurements and revisit if regression persists.
- Batch 9: reuse flat node arena, index and partition scratch across geometry rebuilds; reset node degree and accumulators before reuse; independent temporary trees unchanged; transfer pool on refinement. Remove per-node child closure. Exact comparison in 12 cases across impact/sulfide/moon/tide and both theta values, four steps; population resize and backing-buffer reuse verified. CI and timing pending.

- Batch 9 merged via PR #19 e6ee503ed3502c99f7cadc87324f75dea6549ff6; CI passed run 48018717594.
- Batch 10: compiled cached-pair hydrodynamic kernel with Float64 scalar and SIMD exports, same pair traversal and operation order, no fast math. C source and embedded WASM; runtime exact comparison, warmup and three timed comparisons before selecting SIMD, fallback to JS. Local Node 22 synthetic test (8192 particles, 100000 pairs): all output arrays exactly identical; cached-geometry median JS ~5.87ms, SIMD ~4.17ms, scalar ~4.21ms; not whole-engine speedup. Internal KDK step reuses 4 additional Float64 arrays, public outputs remain independent. Full scene/resize and browser tests added, fixed-duration baseline benchmark now runs in CI with artifact. Full regression and benchmark CI pending; full particle SoA, multithreading and GPU persistence not yet complete.

- Batch 10 merged via PR #20 d38f26c6bef08e87f93f20a04af3cad3bf5a2075; CI passed run 48020662873. Fixed-duration 30s CPU benchmark vs v0.46.0: isolated 512 +1.40%, isolated 2048 +8.49%, impact 512 +3.80%, impact 2048 +1.77% throughput; all max relative state deltas zero, auto selected WASM at 2048. Hardware-dependent results.
- Batch 11: adaptive position-only render interpolation between accepted snapshots, continuous retargeting from current visual pose, no extrapolation; snap on pause, topology/material/mass/smoothing changes or expensive/eco rendering. Both Canvas and WebGL surface use same visual origins; physical state, gravity grid source, saves and diagnostics untouched. Reuse 2 Float64 coordinates per particle, no full snapshot copy per frame. Unit/browser tests added. CI pending.

- Batch 11 merged via PR #21 eeb8d2a96e4a6c99b4b2c49c8e6b232ca2a613db; CI passed run 48021270193.
- Batch 12: fixed simulated-time chemistry events at 30s boundaries on CPU and GPU; clip integrator horizon rather than changing CFL or skipping interactions. Old overdue saves process once at their current state; roundoff tolerance <=8.64 microseconds, GPU fallback if boundary overshot beyond tolerance. V8 comparison at 128/256/512 with budgets 1/8/32: event times 30/60/90/120s, counts 3/6/10 respectively independent of budget; maximum observed relative difference below 5e-14 in 1 vs 8 comparisons. This deliberately corrects prior batch-dependent event scheduling; chemistry-enabled trajectories may differ from old versions. Added real accelerated-session browser clock test. CI pending.

- Batch 12 merged via PR #22 f463f63280d4e22c8d4def5389ca412ac64db302; CI passed run 48021814842.
- Batch 13: reproducible Float64 compiled symmetric dual-tree traversal, same softening, theta, order, exact/approx counts and energy; no fast math. Independent JS reference and guarded auto backend with warmup and three exact timed comparisons. Local Node 22 synthetic test: exact force arrays, energy, counts and node accumulators at 128/257/1024/4096; median at 4096 theta .45 7.936→2.899ms including transfers; not whole-engine speedup. Added forced-JS vs forced-WASM scene and resize tests, browser check, isolated gravity benchmark in CI. CI pending. Full multicore, GPU persistence, multiresolution and advanced physical approximations remain open.
