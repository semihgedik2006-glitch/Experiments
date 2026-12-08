import { test } from "node:test";
import assert from "node:assert/strict";
import { googleProfilUrl, sameAsLinks } from "../src/lib/profil-links";

test("Google-Profil nur bei gültiger Place-ID", () => {
  assert.equal(googleProfilUrl(null), null);
  assert.equal(googleProfilUrl("kurz"), null);
  assert.equal(googleProfilUrl("x y<z>abcdefgh"), null);
  assert.equal(googleProfilUrl("ChIJabcdefghij12345"), "https://www.google.com/maps/place/?q=place_id:ChIJabcdefghij12345");
});

test("sameAs enthält Netzwerke und Google-Profil ohne Doppelte", () => {
  const social = { a: "https://x.de/a", b: "https://x.de/a" };
  assert.deepEqual(sameAsLinks(social), ["https://x.de/a"]);
  assert.equal(sameAsLinks(social, "ChIJabcdefghij12345").length, 2);
});
