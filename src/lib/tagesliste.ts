import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/format";
import { erreichbarkeitText } from "@/lib/erreichbarkeit";
import { FORTSCHRITT_LABEL, UNBEARBEITET } from "@/lib/fortschritt";
import { siteConfig } from "@/lib/site-config";
import { standLinks } from "@/lib/stand-link";

/**
 * Die Tagesliste: jeden Morgen eine Mail an jedes Studio.
 *
 * Darin steht, was heute zu tun ist - wen noch niemand erreicht hat und
 * wer heute zum Termin kommt. Das ersetzt nicht den Adminbereich, es holt
 * ihn in den Posteingang: Wer morgens die Mails liest, sieht die Liste,
 * ohne sich erst anmelden zu müssen.
 *
 * Bewusst nur, wenn es etwas gibt. Eine tägliche Mail "heute nichts" wird
 * nach einer Woche ungelesen weggeklickt - und dann auch an dem Tag, an
 * dem etwas drinsteht.
 *
 * Einmal pro Studio und Tag (MailLog). Läuft der Auslöser zweimal, etwa
 * weil Vercel ihn wiederholt, bekommt niemand die Liste doppelt.
 *
 * Unter jeder offenen Anfrage stehen Knöpfe für den Stand (@/lib/stand-link).
 * Je weniger Schritte zwischen Anruf und Eintrag liegen, desto eher wird
 * eingetragen - und eine Anfrage, die niemand abhakt, kommt jeden Morgen
 * wieder.
 */

/** Für die HTML-Fassung: Namen und Wünsche kommen aus einem Formular. */
export function htmlText(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const KNOPF_STIL =
  "display:inline-block;margin:4px 6px 4px 0;padding:9px 14px;border:1px solid #1a1a1a;border-radius:999px;color:#1a1a1a;text-decoration:none;font-size:14px;";

/** Die Knöpfe einer Anfrage, als Textzeilen und als HTML. */
export function standKnoepfe(basis: string, anfrageId: string, jetzt: Date = new Date()) {
  const links = standLinks(basis, anfrageId, jetzt);
  return {
    text: ["  Stand eintragen:", ...links.map((l) => `    ${FORTSCHRITT_LABEL[l.stand]}: ${l.url}`)],
    html: `<p style="margin:6px 0 0 0;">${links
      .map((l) => `<a href="${htmlText(l.url)}" style="${KNOPF_STIL}">${htmlText(FORTSCHRITT_LABEL[l.stand])}</a>`)
      .join("")}</p>`,
  };
}

type Ergebnis = { studios: number; verschickt: number; uebersprungen: number; fehlgeschlagen: number };

/** Der heutige Kalendertag in deutscher Ortszeit, als UTC-Mitternacht. */
export function heuteGrenzen(jetzt: Date = new Date()) {
  const text = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(jetzt);
  const [jahr, monat, tag] = text.split("-").map(Number);
  return {
    heute: new Date(Date.UTC(jahr, monat - 1, tag)),
    morgen: new Date(Date.UTC(jahr, monat - 1, tag + 1)),
    // Für den Vergleich mit createdAt der MailLog: Beginn des Tages
    // reicht hier ungefähr - eine Stunde Zeitzonenversatz ist egal, solange
    // der Lauf einmal am Morgen kommt.
    tagText: text,
  };
}

export async function tageslistenVerschicken(
  senden: (an: string, betreff: string, text: string, html?: string) => Promise<boolean>,
  jetzt: Date = new Date(),
): Promise<Ergebnis> {
  const { heute, morgen } = heuteGrenzen(jetzt);
  const ergebnis: Ergebnis = { studios: 0, verschickt: 0, uebersprungen: 0, fehlgeschlagen: 0 };

  const studios = await prisma.studioLocation.findMany({ orderBy: { sortOrder: "asc" } });

  for (const studio of studios) {
    ergebnis.studios += 1;
    const an = studio.email?.trim();
    if (!an) {
      ergebnis.uebersprungen += 1;
      continue;
    }

    // Schon heute verschickt? Dann nicht noch einmal.
    const schon = await prisma.mailLog.findFirst({
      where: { art: "TAGESLISTE", empfaenger: an, ok: true, createdAt: { gte: heute } },
      select: { id: true },
    });
    if (schon) {
      ergebnis.uebersprungen += 1;
      continue;
    }

    const [offen, termine] = await Promise.all([
      prisma.booking.findMany({
        where: {
          studioId: studio.id,
          fortschritt: { in: UNBEARBEITET },
          status: { not: "CANCELLED" },
        },
        orderBy: { createdAt: "asc" },
        take: 30,
      }),
      prisma.booking.findMany({
        where: {
          status: "CONFIRMED",
          OR: [
            { studioId: studio.id, slot: { is: { date: { gte: heute, lt: morgen } } } },
            { slot: { is: { studioId: studio.id, date: { gte: heute, lt: morgen } } } },
            { studioId: studio.id, slotId: null, terminTag: { gte: heute, lt: morgen } },
          ],
        },
        include: { slot: true },
      }),
    ]);

    if (offen.length === 0 && termine.length === 0) {
      ergebnis.uebersprungen += 1;
      continue;
    }

    const uhrzeit = (b: (typeof termine)[number]) => b.slot?.startTime ?? b.terminUhrzeit ?? "";
    termine.sort((a, b) => uhrzeit(a).localeCompare(uhrzeit(b)));

    const ort = studio.name.replace(/^Körperformen\s+/i, "");
    const zeilen: string[] = [`Guten Morgen ${ort},`, "", `hier ist eure Liste für ${formatDate(heute)}.`];
    const html: string[] = [
      `<p>Guten Morgen ${htmlText(ort)},</p>`,
      `<p>hier ist eure Liste für ${htmlText(formatDate(heute))}.</p>`,
    ];

    if (termine.length > 0) {
      zeilen.push("", `HEUTE IM STUDIO (${termine.length})`);
      html.push(`<h3 style="margin:24px 0 8px 0;font-size:15px;">Heute im Studio (${termine.length})</h3>`, "<ul>");
      for (const b of termine) {
        const zeile = `${uhrzeit(b) ? `${uhrzeit(b)} Uhr` : "Uhrzeit offen"}: ${b.name}, ${b.phone}${b.zuZweit ? " (zu zweit)" : ""}`;
        zeilen.push(`- ${zeile}`);
        html.push(`<li>${htmlText(zeile)}</li>`);
      }
      html.push("</ul>");
    }

    if (offen.length > 0) {
      zeilen.push("", `NOCH ZU ERREICHEN (${offen.length}, älteste zuerst)`);
      html.push(
        `<h3 style="margin:24px 0 8px 0;font-size:15px;">Noch zu erreichen (${offen.length}, älteste zuerst)</h3>`,
      );
      for (const b of offen) {
        const teile = [
          `- ${b.name}, ${b.phone}`,
          `  eingegangen ${formatDate(b.createdAt)} · ${FORTSCHRITT_LABEL[b.fortschritt]}`,
          `  erreichbar: ${erreichbarkeitText(b.erreichbarkeit)}`,
        ];
        if (b.terminWunsch) teile.push(`  Wunschzeit: ${b.terminWunsch}`);
        if (b.sprache === "en") teile.push("  bitte auf Englisch zurückrufen");
        const knoepfe = standKnoepfe(siteConfig.url, b.id, jetzt);
        zeilen.push(...teile, ...knoepfe.text, "");
        html.push(
          `<div style="margin:0 0 18px 0;padding:12px 14px;border:1px solid #dddddd;border-radius:10px;">`,
          `<p style="margin:0;"><strong>${htmlText(b.name)}</strong>, ${htmlText(b.phone)}</p>`,
          ...teile.slice(1).map((t) => `<p style="margin:2px 0 0 0;color:#555555;font-size:14px;">${htmlText(t.trim())}</p>`),
          knoepfe.html,
          "</div>",
        );
      }
    }

    const adminUrl = `${siteConfig.url}/admin/bookings?studio=${studio.id}`;
    zeilen.push(
      "",
      "Den Stand tragt ihr über die Links bei der Anfrage ein oder im Adminbereich (dort auch: war da, Mitglied ...):",
      adminUrl,
      "",
      "Diese Mail kommt nur an Tagen, an denen etwas ansteht.",
    );
    html.push(
      `<p style="margin:24px 0 0 0;">Den Stand tragt ihr mit den Knöpfen bei der Anfrage ein. Nach dem Klick einmal „Bestätigen“ drücken. Alles Weitere (war da, Mitglied ...) im <a href="${htmlText(adminUrl)}">Adminbereich</a>.</p>`,
      `<p style="color:#555555;font-size:13px;">Diese Mail kommt nur an Tagen, an denen etwas ansteht.</p>`,
    );

    const betreff = `Tagesliste ${ort}: ${termine.length} ${termine.length === 1 ? "Termin" : "Termine"}, ${offen.length} offen`;
    const htmlMail = `<div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;font-size:15px;line-height:1.45;color:#1a1a1a;">${html.join("")}</div>`;
    const ok = await senden(an, betreff, zeilen.join("\n"), htmlMail).catch(() => false);
    if (ok) ergebnis.verschickt += 1;
    else ergebnis.fehlgeschlagen += 1;
  }

  return ergebnis;
}
