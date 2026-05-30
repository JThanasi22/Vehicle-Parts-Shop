# Vehicle inspection diagram image

The admin inspection diagram (`VehicleInspectionDiagram.tsx`) renders
`/car-topdown.svg` from this folder as its background.

Drop the Gemini top-down car SVG here as: **`frontend/public/car-topdown.svg`**

Notes:
- The image is a **top-down view with the front pointing LEFT** — the marker
  coordinates in `frontend/src/lib/vehicleInspection.ts` assume that.
- The container aspect ratio is set to `1408/768` to match the SVG, so the
  markers map 1:1 onto the artwork.
- Marker placement: Front (left end), Back (right end), Engine (hood),
  Wheels (front-right wheel), Brakes (rear-left wheel), Right (top flank),
  Left (bottom flank).

After adding the file, the marker positions can be nudged a few percent each
to sit exactly on the wheels/panels.
