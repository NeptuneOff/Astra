# Native migration inventory
Reference main: 3ee384077ab721b378f24f050be5abbfefd1b0d6.
- [x] Bootstrap C++23, Windows/Linux CI run 48082992335.
- [ ] Float64 SoA geometry: direct density/gravity and momentum fixture implemented; CI validated (run 48683409894). Preserve 10-field packet order m,x,y,vx,vy,u,h,rho0,stiffness,material; AU/solar mass/day units. Tree order and hierarchical gravity pending.
- [ ] fluid.js: cold/thermal EOS, Balsara viscosity, KDK/CFL, hydrostatic initialization, refinement, clusters, energy, fixed simulated-time chemistry (FeS/NiS), nine material IDs.
- [ ] sph-world.js / sph-session.js: all 13 scenarios, deterministic seed/variation, time budget, JSON compatibility, undo/redo.
- [ ] sph-app.js / index.html: object placement, mass/radius/composition/velocity, selection, tracking, camera, inspector, settings, diagnostics, PNG.
- [ ] sph-render.js / sph-surface.js / gravity-grid.js: surface field, sprites, grains, thermal/material colors, interpolation, grid.
- [ ] chem-lab.html: inventory separate chemical laboratory and port its functionality.
- [ ] Exact scene fixtures and fixed-duration conservation/convergence; then SIMD, deterministic multicore, Vulkan compute with fallback.
- [ ] SDL3/Vulkan desktop, Windows/Linux packaging, Steamworks (no publication without authorization).
No measured native performance gains. No playable build yet.

## 2026-12-10: reference physics
- Gravity-only KDK and orbital conservation/convergence regression registered in CTest (544fd7c).
- SPH pressure, thermal closure, Balsara viscosity (934a471); push CI successful, but that run did not compile the new header.
- Particle-only adaptive CFL/KDK and energy components (ed0dbc2); JS-derived three-particle compression fixture (3b9a250), registered in CTest (78bf90a). CI validated (run 48683409894).
- Reference remains O(N²), fixed smoothing lengths, no external bodies, no chemistry, no claim of hydrodynamic long-duration conservation or performance parity. Next gates: verify fixture CI, long-duration energy/convergence, body coupling, chemistry and refinement.

## 2026-12-10: robustness
- Guard zero denominator in Balsara limiter for stationary pressureless particles (7a72946). Explicitly choose zero viscosity limiter in the degenerate state rather than NaN.
- Coincident cold-particle regression added to existing hydro CTest (cbc33d8); CI validated after zero-stiffness fix (1f6d25c, run 48683409894).
- Previous hydro fixture CI: https://github.com/NeptuneOff/Astra/actions/runs/48558896621 (reported successful before this change).
- Chemistry, long-duration hydro validation, hierarchical gravity and desktop remain open. No performance claim.

## 2026-12-11: CI gate restored
- Zero stiffness is accepted for pressureless particles; negative stiffness remains invalid (1f6d25c).
- Linux and Windows Release configure, build and CTest all passed in https://github.com/NeptuneOff/Astra/actions/runs/48683409894.
- Next numerical gate: long-duration hydro conservation and timestep convergence; chemistry still unported. No benchmark or desktop release validated.
