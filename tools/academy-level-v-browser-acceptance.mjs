// Reuse the full gated course lifecycle and its cleanup checks.
process.argv.push('--level-v');
await import('./academy-level-iii-browser-acceptance.mjs');
