# Pixel Shading Reference

A small React + TypeScript reference tool for studying pixel-art lighting on simple forms.

## MVP

- One shape visible at a time.
- Shape order: cube, sphere, cylinder, cone, pyramid.
- Five fixed tones: `#ffffff`, `#bfbfbf`, `#7f7f7f`, `#404040`, `#000000`.
- Moveable light source with horizontal, vertical, and front-depth controls.
- Optional cast shadow.
- Fixed pixel-art camera/view.

## Future Ideas

- Isometric camera preset.
- Object rotation controls.
- Base color palettes that still quantize into five values.
- Export PNG/SVG reference sprites.
- Presets for common light directions.

## Development

```bash
pnpm install
pnpm dev
pnpm build
```
