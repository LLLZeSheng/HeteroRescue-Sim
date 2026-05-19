# Asset Inventory

This project currently uses code-generated visual assets so the first version can be published without license ambiguity.

| Asset | Source | License note | Use |
|---|---|---|---|
| Ground texture | Generated at runtime in `src/render/Scene3D.tsx` | Project-owned procedural texture | Terrain surface |
| Road texture | Generated at runtime in `src/render/Scene3D.tsx` | Project-owned procedural texture | Road network |
| Rubble texture | Generated at runtime in `src/render/Scene3D.tsx` | Project-owned procedural texture | Collapse zones |
| Building facade texture | Generated at runtime in `src/render/Scene3D.tsx` | Project-owned procedural texture | Damaged buildings |
| UAV/UGV/quadruped models | Built from Three.js primitive geometry | Project-owned procedural geometry | Robot visualization |
| Fire and smoke | Built from Three.js primitive geometry/materials | Project-owned procedural geometry | Dynamic risk visualization |

Future real-map or photorealistic asset additions should include:

- Source URL or local acquisition note.
- License type and attribution requirement.
- File path and usage.
- Replacement instructions if the license is unsuitable for public GitHub/Cloudflare deployment.
