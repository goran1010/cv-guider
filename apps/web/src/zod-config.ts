import * as z from "zod";

// Zod probes `new Function` to compile faster parsers, and the CSP (no unsafe-eval)
// reports the probe as a violation. Object schemas read this when they're built, so
// main.tsx imports this module before anything that imports core.
z.config({ jitless: true });
