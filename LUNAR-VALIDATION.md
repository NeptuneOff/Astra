# ASTRA — Lunar formation validation

The lunar audit is integrated into main. Save schema v3 remains unchanged. This document distinguishes implemented changes from independently validated physical outcomes.

## What is implemented

- Contact-angle and mutual escape-speed calibration with analytic two-point-mass initial conditions; legacy speed/offset still available for references. The standard scenario has total mass 1 Earth mass, impact angle 45°, speed 1.05 mutual escape speed, with seeded variations. Radii have not been independently hydrostatically recalibrated for the changed masses.
- Signed spin periods in hours now set the exact discrete initial angular velocity for encounters. Legacy material spin initialization is preserved elsewhere.
- CPU/GPU particle population capacity raised to 65,536 on this experimental branch (actual maximum viable resolution and save/import sizes require testing).
- Orbital census in world metrics; separate headless analysis adds iterative self-unbinding, post-unbinding connectivity, estimated orbit elements, 90%-mass radius, composition, spin and approximate Roche screening. Individual specific energies use softened self-gravity, thermal and cold compression energy; no tidal potential correction to the individual binding test. Host remains selected by existing connected aggregate classifier. Exact unbinding capped at 1,024 particles per candidate; larger candidates marked unassessed.
- Fixed-index mass-overlap tracking only in headless runs without refinement. Phase tracking restarts on large time gaps, changing orbital direction, unsafe snapshots or a changed host. Sampled phase does not prove continuous tidal survival.
- No physical force, velocity or orbit is changed by the diagnostics.

## Commands

From the repository root, Node.js (no dependencies for the numerical suite):

```sh
node lunar-diagnostics.cjs
node test.js
node campaign-lunar.cjs --suite=reference --sizes=128 --seeds=0 --hours=1 --max-steps=2000 --max-wall-seconds=60 --out=results/smoke
node campaign-lunar.cjs --suite=reference --sizes=1024,2048,4096,8192 --seeds=0 --hours=48 --checkpoint-min=5 --out=results/reference
node campaign-lunar.cjs --suite=sweep --sizes=2048 --seeds=0,1,2 --hours=120 --variation=.1 --checkpoint-min=5 --out=results/sweep
node campaign-lunar.cjs --suite=sweep --sizes=8192 --seeds=0,1,2 --angles=45,50 --speeds=1,1.05 --hours=120 --variation=.1 --checkpoint-min=2 --out=results/refinement-candidates
npm install --no-save playwright
npx playwright install chromium
node browser-test.cjs
```

The example final angles are placeholders for selection after the sweep, not results. At 0% variation different seeds do not meaningfully vary the geometry. The sweep uses seeded particle perturbation at 10%; macroscopic impact angle and speed remain fixed. The runner is CPU-only, bounded per case, and writes append-only JSONL and flat CSV. It never silently overwrites exports. `stop=step-limit/wall-limit/invalid-timestep` means the requested simulated duration was not reached. `first-kernel-overlap` can occur at launch at low N; nominal contact is the crossing of the initial-radius center separation, bracketed by adjacent steps. These events are not equivalent to exact physical contact of deforming surfaces. Before nominal contact the disk mass can include the incoming impactor; interpret phase accordingly. Energy is measured with the CPU model; radiated energy is zero because no cooling is implemented. Global L/P are barycentric engine values; L by reservoir is host-relative and is not their direct sum.

## Validation status

- Analytic reference: legacy 23.369° / 10.589 km/s; A 44.766° / 10.118 km/s; B 44.926° / 10.195 km/s. Six synthetic diagnostic checks and a 10-revolution synthetic phase tracking check executed successfully in a JavaScript runtime. These are not SPH campaign results.
- Full Node regression, real Chromium, WebGPU on hardware, actual post-impact campaign, convergence, energy/dissipation audit and satellite survival have **not** been run in the handoff environment. No claim that a Moon forms.
- P1/P2 still open: adaptive smoothing with consistent grad-h, persistent particle lineage through refinement, isolated-body relaxation and shear/convergence measurements, calibrated multiphase EOS and justified radiative cooling, and hardware CPU/GPU parity at large N.
- The model remains planar, with effective surface-density EOS and softened 3D-like gravity. The Roche thresholds are approximate diagnostics, not a calibrated planar tidal theory.

## v0.44.0 — playtest and report follow-up

- Aggregate editor changes mass, inertial position and center-of-mass velocity independently, retaining composition and relative particle velocities. These are deliberate external interventions, not solver forces; energy drift is rebaselined and edits can be undone.
- Visual geometry is sampled at every physics response, while expensive connected-component binding diagnostics remain throttled. Rendering uses continuous critically damped marker motion, cached matter raster and open or closed osculating conics. Gravity-grid visualization uses locally normalized smooth radial maps with shared lattice vertices; its distortion is schematic and never feeds back into the engine.
- CPU and GPU now use a material-dependent thermal-pressure coefficient (iron 0.6, rock 0.4, ice 0.2) with matching thermal sound-speed terms. These are experimental effective 2D coefficients, not a measured multiphase equation of state. Timestep acceleration limit includes hydrodynamic forces, and the CPU integrator reuses the initial force evaluation.
- Manual refinement can also prioritize bound, under-resolved orbital debris rather than only hot or compressed material. Splits still conserve mass and momentum; energy-change acceptance remains the existing 2% normalized cap. A 256-particle disk test produced 32 orbital splits with normalized energy change 6.074e-4. This is a resolution heuristic, not forced accretion; particle lineage is still not implemented.

### Executed CPU smoke tests (canonical impact, seed 0, variation 0, 1 simulated hour)

| Particles | Steps | Relative energy drift | Relative angular momentum drift | Disk mass (Earth masses) | Outside Roche (Earth masses) | Safe candidates |
|---:|---:|---:|---:|---:|---:|---:|
| 128 | 698 | +1.88695e-4 | +1.57809e-16 | 0.006208 | 0 | 0 |
| 256 | 994 | +1.39799e-4 | +6.31238e-16 | 0.041932 | 0 | 0 |

Both runs reached the requested duration, had finite particle states, and conserved total mass exactly in the reported sums. These runs used the actual engine and diagnostics modules in a JS runtime, not the full exported campaign CLI. The strong resolution dependence of disk mass means the result has not converged. These are not successful Moon-formation demonstrations. Thirteen targeted playtest checks passed against the branch source; browser and full regression suite execution must be verified separately. Full 1,024–8,192 particle, multi-seed and long-term orbital campaigns remain required.
