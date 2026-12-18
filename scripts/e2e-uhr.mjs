// TD-17: feste Uhr für E2E-Läufe. Per `--import` in jeden Node-Prozess des Laufs geladen (Seed, Playwright, `next start`,
// PGlite im Server-Prozess). `SCHULOS_E2E_UHR_OFFSET` (ms) verschiebt `Date` um einen festen Betrag – die Zeit läuft ab dem
// Startzeitpunkt normal weiter, Timer und `performance.now()` bleiben unberührt. Ohne die Variable ändert sich nichts.
// Grund: Specs und Demo-Daten rechnen mit „heute“ (Schuljahr, Halbjahr, Ferien, Fristen); mit dem echten Datum wurden sie
// nach Wochen rot. Den Browser verschiebt e2e/uhr.ts (aus playwright.config.ts).
const offset = Number(process.env.SCHULOS_E2E_UHR_OFFSET);

if (Number.isFinite(offset) && offset !== 0 && !globalThis.__schulosE2eUhr) {
  const RealDate = Date;
  const now = () => RealDate.now() + offset;
  globalThis.Date = new Proxy(RealDate, {
    construct: (target, args, newTarget) => Reflect.construct(target, args.length === 0 ? [now()] : args, newTarget),
    apply: () => new RealDate(now()).toString(),
    get: (target, prop, receiver) => (prop === "now" ? now : Reflect.get(target, prop, receiver)),
  });
  globalThis.__schulosE2eUhr = true;
}
