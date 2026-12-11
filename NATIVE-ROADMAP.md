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

## 2026-12-11: thermal refactor
- Material-specific constant heat capacities and conversion between saved specific sensible energy and kelvin (298.15 K reference); conservative temperature-driven conduction with symmetric pair sweeps.
- Local thermal pressure work and symmetric viscous dissipation are the native default. Negative-energy trial steps are rejected and subdivided, not clipped. Explicit shared legacy mode retains the original web fixture.
- Conduction regressions passed push CI 48778900983; work/expansion/compression regressions passed 48779072741.
- Optional radiative exchange uses explicit exposed 3D surface area, emissivity and background temperature; implicit bounded integration and signed energy ledger. No automatic surface area inference from planar SPH. Integrated over accepted hydro duration; latest CI pending at time of writing.
- Remaining: phase-dependent heat capacities, latent heats, phase EOS and thermal-mechanical transitions, absolute-zero energy representation/save migration, calibrated conductivity and surface exposure, chemistry coupling, operator-split convergence and long-duration closed/open-system energy tests. No claim of full thermal or web/native parity.

## 2026-12-11: absolute thermal and reaction model
- Opt-in `ThermalModel::absolute_phase` / `ThermalWork::phase_aware`: nonnegative caloric energy relative to 0 K, piecewise constant heat capacities, melting/boiling latent reservoirs and solid/liquid/gas fractions for water, iron and nickel. Other six materials retain sensible-only branches; thresholds are fixed normal-pressure approximations, not pressure-dependent phase equilibria. Data: https://openstax.org/books/physics/pages/11-3-phase-change-and-latent-heat and https://libguides.kettering.edu/c.php?g=473752&p=3241838.
- Temperature-preserving one-way migration from legacy sensible packets; explicitly tagged in-memory representation; reject mode mismatches. Persistent save versioning is still needed. The energy zero changes, so pre/post migration raw energy totals are not directly comparable.
- Conservative latent-aware pair conduction, radiative implicit solve in caloric energy, and sensible/latent energy diagnostics. Condensed thermal pressure excludes latent energy; vapour pressure blends into ideal-gas R*T, with a conservative acoustic timestep bound. Existing cold compression law is unchanged: density/rigidity/viscosity phase coupling is not yet a calibrated multiphase EOS.
- Phase/conduction/radiation tests passed CI 48780840939; vapour pressure and mass-ratio tests passed 48781063679. Representation/ledger tests, analytic radiative cooling convergence and fixed-duration two-particle closed energy convergence passed 48781337454.
- Native FeS/NiS packet reactions: deterministic proximity matching, stoichiometric splitting, mass/momentum/element accounting, explicit formation heat and reference shift, bounded discretization correction; optional simulated-time reaction clock. Chemistry regression CI pending at writing. The chemistry remains the web's experimental two-rule condensed-phase model; no chemical kinetics or pressure-dependent equilibrium. Rebuild supplied exposed-surface metadata if reactions split packets.
- Remaining: full material phase coverage, temperature/pressure dependent EOS and transport coefficients, solid/liquid mechanical and density changes with conservative work accounting, phase-dependent conductivity, radiative exposure geometry, persistence and UI, large/long-duration multi-particle validation, scalable neighbor search and full native/web parity.

## 2026-12-11: reaction CI checkpoint
- Push workflow for `d00f6d7eb6b59d7920825ed2e582bb681cc7ddbe` returned completed/success via GitHub Actions. This confirms the workflow status, not independent verification of every numerical assertion or web parity.
- Next implementation gate: remaining material phase coverage and pressure/transport coupling; retain legacy fixture compatibility.
