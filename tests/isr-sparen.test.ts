import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { seitenErneuernHeute } from "../src/lib/aufwaermen";

test("alle Seiten werden nur montags erneuert", () => {
  assert.equal(seitenErneuernHeute(new Date("2026-12-07T05:30:00Z")), true);
  assert.equal(seitenErneuernHeute(new Date("2026-12-03T05:30:00Z")), false);
  assert.equal(seitenErneuernHeute(new Date("2026-12-06T23:30:00Z")), true);
  assert.equal(seitenErneuernHeute(new Date("2026-12-07T23:30:00Z")), false);
});

test("Frist der Seiten bleibt eine Woche", () => {
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  assert.match(layout, /export const revalidate = 604800;/);
});

test("Kunden-Aktionen erneuern nicht alle Seiten", () => {
  for (const datei of ["src/lib/actions/booking.ts", "src/lib/actions/termin.ts"]) {
    assert.doesNotMatch(readFileSync(datei, "utf8"), /revalidatePath\("\/", "layout"\)/, datei);
  }
});

test("Kartenkacheln und Instagram-Bilder landen nicht im ISR-Speicher", () => {
  for (const datei of ["src/app/api/karte/[zoom]/[x]/[y]/route.ts", "src/app/api/instagram/[id]/route.ts"]) {
    const inhalt = readFileSync(datei, "utf8");
    assert.doesNotMatch(inhalt, /next:\s*\{\s*revalidate/, datei);
    assert.match(inhalt, /cache: "no-store"/, datei);
  }
});
