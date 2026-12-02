import { test } from "node:test";
import assert from "node:assert/strict";

process.env.AUTH_SECRET = "nur-fuer-den-test-nur-fuer-den-test";

import { STAND_LINK_TAGE, STAND_LINK_WERTE, standLinkPruefen, standLinkToken, standLinks } from "../src/lib/stand-link";
import { createToken, verifyToken } from "../src/lib/session-token";

const JETZT = new Date("2026-12-03T06:30:00Z");
const TAG = 24 * 60 * 60 * 1000;

test("ein frischer Link gilt für genau diese Anfrage und diesen Stand", () => {
  const token = standLinkToken("anfrage1", "ANGERUFEN", JETZT);
  assert.deepEqual(standLinkPruefen(token, JETZT), { ok: true, anfrageId: "anfrage1", stand: "ANGERUFEN" });
});

test("gilt eine Woche und danach nicht mehr", () => {
  const token = standLinkToken("anfrage1", "KEIN_INTERESSE", JETZT);
  assert.equal(standLinkPruefen(token, new Date(JETZT.getTime() + STAND_LINK_TAGE * TAG - 1000)).ok, true);
  assert.deepEqual(standLinkPruefen(token, new Date(JETZT.getTime() + STAND_LINK_TAGE * TAG + 1000)), {
    ok: false,
    grund: "abgelaufen",
  });
});

test("eine andere Anfrage einsetzen macht den Link ungültig", () => {
  const [, stand, ablauf, sig] = standLinkToken("anfrage1", "ANGERUFEN", JETZT).split(".");
  assert.deepEqual(standLinkPruefen(`anfrage2.${stand}.${ablauf}.${sig}`, JETZT), { ok: false, grund: "ungueltig" });
});

test("einen anderen Stand einsetzen macht den Link ungültig", () => {
  const [id, , ablauf, sig] = standLinkToken("anfrage1", "ANGERUFEN", JETZT).split(".");
  assert.deepEqual(standLinkPruefen(`${id}.KEIN_INTERESSE.${ablauf}.${sig}`, JETZT), { ok: false, grund: "ungueltig" });
});

test("das Ablaufdatum verlängern macht den Link ungültig, nicht abgelaufen", () => {
  const [id, stand, ablauf, sig] = standLinkToken("anfrage1", "ANGERUFEN", JETZT).split(".");
  const spaeter = new Date(JETZT.getTime() + 30 * TAG);
  assert.deepEqual(standLinkPruefen(`${id}.${stand}.${Number(ablauf) + 60 * TAG}.${sig}`, spaeter), {
    ok: false,
    grund: "ungueltig",
  });
});

test("Stände, die es per Link nicht gibt, werden auch mit Signatur abgelehnt", () => {
  for (const stand of ["NICHT_ERSCHIENEN", "MITGLIED", "ERSCHIENEN", "NEU", "CANCELLED"]) {
    const [id, , ablauf, sig] = standLinkToken("anfrage1", "ANGERUFEN", JETZT).split(".");
    assert.equal(standLinkPruefen(`${id}.${stand}.${ablauf}.${sig}`, JETZT).ok, false, stand);
  }
});

test("Unsinn wird abgelehnt", () => {
  for (const token of ["", undefined, null, "a.b.c", "a.ANGERUFEN.abc.sig", "....", "a.ANGERUFEN.1.x.y"]) {
    assert.equal(standLinkPruefen(token, JETZT).ok, false, String(token));
  }
});

test("ein anderer Schlüssel macht alle Links ungültig", () => {
  const token = standLinkToken("anfrage1", "ANGERUFEN", JETZT);
  process.env.AUTH_SECRET = "ein-anderer-schluessel-ein-anderer";
  try {
    assert.equal(standLinkPruefen(token, JETZT).ok, false);
  } finally {
    process.env.AUTH_SECRET = "nur-fuer-den-test-nur-fuer-den-test";
  }
});

test("ein Link ist keine Anmeldung und eine Anmeldung kein Link", () => {
  assert.equal(verifyToken(standLinkToken("anfrage1", "ANGERUFEN")), null);
  assert.equal(standLinkPruefen(createToken("anfrage1")).ok, false);
});

test("je Anfrage ein Link pro erlaubtem Stand, ohne doppelten Schrägstrich", () => {
  const links = standLinks("https://example.org/", "anfrage1", JETZT);
  assert.deepEqual(
    links.map((l) => l.stand),
    [...STAND_LINK_WERTE],
  );
  for (const l of links) {
    assert.ok(l.url.startsWith("https://example.org/stand/anfrage1."), l.url);
    const token = l.url.split("/stand/")[1];
    assert.deepEqual(standLinkPruefen(token, JETZT), { ok: true, anfrageId: "anfrage1", stand: l.stand });
  }
});
