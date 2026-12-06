# Reference assets

The Phase 1 rebuild is compared against `reference/ui-reference.png`
(827 × 533, supplied with the rebuild prompt).

That file is **not yet in this folder**. Add it, then run:

```
cd apps/web
npm run test:e2e   # regenerates artifacts/phase1-1440.png
npm run overlay    # writes artifacts/phase1-overlay.png (50% blend)
```

Until the file is present, `npm run overlay` exits with a specific message
naming this path instead of writing a misleading comparison image.
