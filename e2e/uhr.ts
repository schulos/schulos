// TD-17: Browser-Uhr auf die feste E2E-Uhr verschieben (Server, Seed und Playwright: scripts/e2e-uhr.mjs). Sonst rendert der
// Server Datumstexte mit der festen Uhr und der Browser hydriert mit der echten (React #418) bzw. hält Fristen für abgelaufen.
// Eingehängt über die Instrumentierung von Playwright (`runAfterCreateBrowserContext`, dieselbe, über die der Runner Traces
// aufzeichnet) – gilt damit für jeden Kontext, auch für `browser.newContext()` in den Specs. Interne API, Version per
// package-lock fest; bricht sie bei einem Update, schlägt `registerE2eBrowserClock` laut fehl statt still nichts zu tun.
import * as core from "playwright-core";
import type { BrowserContext } from "@playwright/test";

type Instrumentation = { addListener(listener: { runAfterCreateBrowserContext?: (context: BrowserContext) => Promise<void> }): void };

/** Browser-seitiger Teil: `Date` um `ms` verschieben, die Zeit läuft normal weiter (wie scripts/e2e-uhr.mjs). */
function shiftDate(ms: number) {
  const g = globalThis as typeof globalThis & { __schulosE2eUhr?: boolean };
  if (g.__schulosE2eUhr) return;
  const RealDate = Date;
  const now = () => RealDate.now() + ms;
  g.Date = new Proxy(RealDate, {
    construct: (target, args, newTarget) => Reflect.construct(target, args.length === 0 ? [now()] : args, newTarget),
    apply: () => new RealDate(now()).toString(),
    get: (target, prop, receiver) => (prop === "now" ? now : Reflect.get(target, prop, receiver)),
  });
  g.__schulosE2eUhr = true;
}

let registered = false;

export function registerE2eBrowserClock() {
  const offset = Number(process.env.SCHULOS_E2E_UHR_OFFSET);
  if (registered || !Number.isFinite(offset) || offset === 0) return;
  // CommonJS-Modul: `_instrumentation` hängt am Playwright-Objekt (`module.exports`), unter ESM also an `default`
  const lib = core as unknown as { default?: { _instrumentation?: Instrumentation }; _instrumentation?: Instrumentation };
  const instrumentation = lib.default?._instrumentation ?? lib._instrumentation;
  if (typeof instrumentation?.addListener !== "function") {
    throw new Error("TD-17: Playwright-Instrumentierung nicht gefunden – feste Browser-Uhr (e2e/uhr.ts) an die neue Version anpassen");
  }
  instrumentation.addListener({
    runAfterCreateBrowserContext: async (context) => {
      await context.addInitScript(shiftDate, offset);
    },
  });
  registered = true;
}
