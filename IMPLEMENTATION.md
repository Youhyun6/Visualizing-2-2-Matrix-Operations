# Linear Algebra Lab implementation

## Existing project

- `math.js`: dependency-free, row-major 2×2 calculations; SVD, real eigendecomposition and matrix interpolation. Retain this tested foundation.
- `lesson-math.js`: invertible QR-based basis paths. Reuse the passive path, including explicit orientation relabeling for opposite-handed frames.
- `app.js` / `styles.css`: Canvas multiplication and chained matrices.
- `basis-view.js` / `factor-journey.js`: separate SVG renderers, fixed coordinate comparison and factor playback. The moving coordinate-vector diagram needs a clearer separation from physical space.
- `tests/`: browser-based math tests and a Python standard-library Chrome runner. No dependency installation or build is required.

## Architecture and phases

1. **Math:** add `lab/math.js`: typed world/basis coordinates, basis validity, C⁻¹AB, prescribed eigenbasis validation, stable QR. Keep exact values separate from formatting.
2. **Renderer and passive basis:** add one `lab/plane.js` SVG renderer with equal scale, zoom/pan, real B-grid generation, shapes and component arrows. Add a Change of Basis mode with numeric input and draggable basis endpoints. Verify Bc = x at every frame.
3. **Multiplication:** preserve up to six composed matrices; show column images and component sum, computational view, singular shape images and eigenvector input choices.
4. **Eigen:** separate original world, coordinate-component diagram and output world. Read coordinates passively, apply D to components, reconstruct with P. Include the exact supplied (unnormalized) P example and oblique/unsupported cases.
5. **SVD:** input/output basis correspondence, unit-circle direction discovery, singular axis and unit-vector distinction, passive input reading, diagonal scaling and output reconstruction. Include reflection and rank loss.
6. **QR:** Gram–Schmidt projection, residual and normalization; explain orthogonal completion when a column is zero or dependent. Show R = QᵀA and QR = A.
7. **UI and verification:** left mode navigation, top matrix editors and clickable factors, central planes, right explanation/calculation, bottom timeline. Verify native dragging/playback, mobile layout, all toggles and mathematical invariants.

`lab/timeline.js` owns animation state. `lab/modes/` owns pure mathematical scene construction. `lab/ui.js` connects DOM input and scene state. All primary modes use the same renderer. The previous application is retained at `classic.html`, with its original scripts and tests, as an additional active factor-playback view.

## Mathematical contract

Physical vectors are explicitly `space: world`; coordinate tuples are `space: basis` and include their basis matrix. The renderer never treats a coordinate tuple as a physical vector implicitly. Coordinate diagrams have their own clearly labeled panels. Passive changes cannot move x. Active changes may collapse a grid; invalid coordinate bases are rejected. Reflection of a coordinate frame is a final axis relabeling, never interpolation through a singular basis.

## Validation log

- Phase 1: math foundation, prescribed eigenbasis and QR identities passed (4 groups, 3,292 assertions).
- Phase 2: common renderer and passive basis UI passed (6 groups, 3,432 assertions), including identical physical x pixels at every checkpoint.
- Phase 3: geometric/computational multiplication, singular shapes and matrix composition passed (7 groups, 3,540 assertions).
- Phase 4: eigenbasis read/scale/reconstruction and the exact requested example passed (8 groups, 3,618 assertions).
- Phase 5: SVD input/output discovery, rank loss and reflection passed (9 groups, 4,096 assertions).
- Phase 6: QR projection, perpendicular residual, zero/dependent columns and reconstruction passed (10 groups, 4,195 assertions).
- Phase 7: native browser checks passed for basis dragging, SVD unit-circle dragging, all four operation playbacks, single-step replay, display options, equal scales, all five modes at 390px, reduced motion and no browser exceptions. Screenshot review found label collisions; the common renderer now places labels with collision avoidance and gives physical vectors priority.
- Preserved classic app: 27 groups, 15,251 assertions passed. Its tests now point to `classic.html`.
- Final boundary-case audit: 11 new-app groups, 4,199 assertions passed. Tiny nonzero singular values are distinguished from collapse, and a zero first QR column does not prevent normalizing a nonzero second residual. Total math/UI coverage across both apps: 38 groups, 19,450 assertions, plus native browser interaction checks.

The only implementation failures encountered during validation were a UI integration syntax error and a drag handle obscured by component lines; both were fixed and the corresponding checks rerun successfully. All requested primary modes are connected to the common engine.
