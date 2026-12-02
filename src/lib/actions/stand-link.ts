"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "@/lib/revalidieren";
import { prisma } from "@/lib/prisma";
import { FORTSCHRITT_LABEL } from "@/lib/fortschritt";
import { STAND_LINK_ERLAUBT_VON, standLinkPruefen } from "@/lib/stand-link";

/**
 * Trägt den Stand aus einem Link der Tagesliste ein (@/lib/stand-link).
 *
 * Geprüft wird hier noch einmal alles, nicht nur auf der Seite: Der Knopf
 * ist ein gewöhnliches Formular, das jeder auch ohne die Seite abschicken
 * kann. Was die Seite danach zeigt, liest sie selbst aus der Datenbank -
 * diese Aktion meldet nichts zurück, was man ihr glauben müsste.
 */
export async function standPerLinkSetzen(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const pruefung = standLinkPruefen(token);
  if (!pruefung.ok) redirect(`/stand/${encodeURIComponent(token)}`);

  // updateMany mit Bedingung statt lesen-dann-schreiben: Drücken zwei
  // Leute gleichzeitig, gewinnt einer, und eine Anfrage, die inzwischen
  // weiter ist, bleibt unberührt.
  const geaendert = await prisma.booking.updateMany({
    where: {
      id: pruefung.anfrageId,
      status: { not: "CANCELLED" },
      fortschritt: { in: [...STAND_LINK_ERLAUBT_VON], not: pruefung.stand },
    },
    data: { fortschritt: pruefung.stand, fortschrittAm: new Date() },
  });

  if (geaendert.count > 0) {
    revalidatePath("/admin/bookings");
    revalidatePath("/admin/auswertung");
    try {
      const anfrage = await prisma.booking.findUnique({
        where: { id: pruefung.anfrageId },
        select: { name: true, studioId: true },
      });
      await prisma.protokoll.create({
        data: {
          // Niemand ist angemeldet - wer es war, weiß nur das Postfach
          // des Studios. Das steht dann auch so da.
          wer: "Link aus der Tagesliste",
          art: "STATUS",
          bereich: "Buchung",
          betreff: `Anfrage von ${anfrage?.name ?? "?"}`.slice(0, 200),
          detail: `Fortschritt „${FORTSCHRITT_LABEL[pruefung.stand]}“`,
          studioId: anfrage?.studioId ?? null,
        },
      });
    } catch (error) {
      console.error("Protokollzeile konnte nicht geschrieben werden:", error);
    }
  }

  redirect(`/stand/${token}`);
}
