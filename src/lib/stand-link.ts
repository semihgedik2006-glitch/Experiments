import { createHmac, timingSafeEqual } from "crypto";
import type { Fortschritt } from "@/generated/prisma/enums";

/**
 * Die Knöpfe in der Tagesliste: ein Link je Anfrage und Stand.
 *
 * Das Studio soll den Stand einer Anfrage eintragen können, ohne sich erst
 * im Adminbereich anzumelden. Der Link ist deshalb selbst der Ausweis -
 * und entsprechend eng geschnitten:
 *
 * - Er gilt für GENAU EINE Anfrage und GENAU EINEN Stand. Wer ihn in die
 *   Hände bekommt, kann nichts anderes damit tun, auch keine andere
 *   Anfrage ändern: Beides steht in der Signatur.
 * - Er läuft ab. Die Liste kommt jeden Morgen neu, eine Woche reicht.
 * - Nur die vier Stände, die ein Anruf ergibt. "Nicht erschienen" fehlt
 *   mit Absicht: Dieser Stand schickt dem Gast eine Mail.
 * - Das Öffnen ändert NICHTS. Postfächer und Sicherheitsprogramme rufen
 *   Links in Mails vorab auf; eingetragen wird erst mit dem Knopf auf der
 *   Seite (/stand/...).
 *
 * Der Schlüssel ist AUTH_SECRET, aber mit eigenem Vorsatz in der
 * Signatur: Ein Link aus der Tagesliste ist nie eine gültige Anmeldung
 * und umgekehrt.
 */

export const STAND_LINK_TAGE = 7;

/** Die Stände, die per Link gesetzt werden dürfen - in der Reihenfolge der Knöpfe. */
export const STAND_LINK_WERTE = [
  "ANGERUFEN",
  "NICHT_ERREICHT",
  "TERMIN_VEREINBART",
  "KEIN_INTERESSE",
] as const satisfies readonly Fortschritt[];

export type StandLinkWert = (typeof STAND_LINK_WERTE)[number];

/**
 * Nur solange die Anfrage noch am Anfang steht. Ein alter Link darf eine
 * Anfrage, die inzwischen "War da" oder "Mitglied" ist, nicht zurücksetzen.
 */
export const STAND_LINK_ERLAUBT_VON: readonly Fortschritt[] = ["NEU", "NICHT_ERREICHT", "ANGERUFEN"];

const VORSATZ = "stand-link:v1";

function signatur(anfrageId: string, stand: string, ablauf: number) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET ist nicht gesetzt.");
  return createHmac("sha256", secret).update(`${VORSATZ}:${anfrageId}:${stand}:${ablauf}`).digest("base64url");
}

export function standLinkToken(anfrageId: string, stand: StandLinkWert, jetzt: Date = new Date()): string {
  const ablauf = jetzt.getTime() + STAND_LINK_TAGE * 24 * 60 * 60 * 1000;
  return `${anfrageId}.${stand}.${ablauf}.${signatur(anfrageId, stand, ablauf)}`;
}

export type StandLinkErgebnis =
  | { ok: true; anfrageId: string; stand: StandLinkWert }
  | { ok: false; grund: "ungueltig" | "abgelaufen" };

export function standLinkPruefen(token: string | undefined | null, jetzt: Date = new Date()): StandLinkErgebnis {
  const teile = (token ?? "").split(".");
  if (teile.length !== 4) return { ok: false, grund: "ungueltig" };
  const [anfrageId, stand, ablaufText, sig] = teile;
  if (!anfrageId || !/^\d{1,16}$/.test(ablaufText)) return { ok: false, grund: "ungueltig" };
  if (!(STAND_LINK_WERTE as readonly string[]).includes(stand)) return { ok: false, grund: "ungueltig" };

  const ablauf = Number(ablaufText);
  let erwartet: string;
  try {
    erwartet = signatur(anfrageId, stand, ablauf);
  } catch {
    return { ok: false, grund: "ungueltig" };
  }
  const a = Buffer.from(sig);
  const b = Buffer.from(erwartet);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, grund: "ungueltig" };

  // Erst nach der Signatur: Wer am Datum dreht, erfährt nur "ungültig".
  if (jetzt.getTime() > ablauf) return { ok: false, grund: "abgelaufen" };
  return { ok: true, anfrageId, stand: stand as StandLinkWert };
}

/** Die Adressen der Knöpfe einer Anfrage, in der Reihenfolge von STAND_LINK_WERTE. */
export function standLinks(basis: string, anfrageId: string, jetzt: Date = new Date()) {
  return STAND_LINK_WERTE.map((stand) => ({
    stand,
    url: `${basis.replace(/\/$/, "")}/stand/${standLinkToken(anfrageId, stand, jetzt)}`,
  }));
}
