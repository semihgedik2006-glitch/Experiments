import type { Metadata } from "next";
import { CheckCircle2, CircleAlert } from "lucide-react";
import { Container } from "@/components/ui/container";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/format";
import { FORTSCHRITT_LABEL } from "@/lib/fortschritt";
import { STAND_LINK_ERLAUBT_VON, standLinkPruefen } from "@/lib/stand-link";
import { standPerLinkSetzen } from "@/lib/actions/stand-link";

// Jeder Aufruf liest den Stand frisch. Eine zwischengespeicherte Fassung
// würde nach dem Eintragen weiter "Bestätigen" zeigen.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Stand eintragen",
  // Die Adresse ist der Ausweis für eine Anfrage. Sie gehört in keine
  // Suchmaschine und in keinen Referrer.
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

/**
 * Ziel der Knöpfe in der Tagesliste (@/lib/stand-link).
 *
 * Das Öffnen trägt nichts ein - erst der Knopf "Bestätigen". Postfächer
 * und Sicherheitsprogramme rufen Links in Mails vorab auf; ohne diesen
 * Zwischenschritt stünde jede Anfrage morgens um halb sieben auf dem
 * Stand des ersten Links.
 */
export default async function StandSeite({ params }: { params: Promise<{ token: string }> }) {
  const { token: roh } = await params;
  const token = decodeURIComponent(roh);
  const pruefung = standLinkPruefen(token);

  if (!pruefung.ok) {
    return (
      <Rahmen>
        <Hinweis
          titel={pruefung.grund === "abgelaufen" ? "Dieser Link ist abgelaufen" : "Dieser Link ist nicht gültig"}
          text={
            pruefung.grund === "abgelaufen"
              ? "Die Knöpfe aus der Tagesliste gelten eine Woche. Nimm die Mail von heute oder trag den Stand im Adminbereich ein."
              : "Bitte öffne den Knopf noch einmal direkt aus der Mail oder trag den Stand im Adminbereich ein."
          }
        />
      </Rahmen>
    );
  }

  const anfrage = await prisma.booking.findUnique({
    where: { id: pruefung.anfrageId },
    select: { name: true, createdAt: true, fortschritt: true, status: true, studio: { select: { name: true } } },
  });

  if (!anfrage) {
    return (
      <Rahmen>
        <Hinweis
          titel="Diese Anfrage gibt es nicht mehr"
          text="Sie wurde inzwischen gelöscht. Es ist nichts weiter zu tun."
        />
      </Rahmen>
    );
  }

  const ziel = FORTSCHRITT_LABEL[pruefung.stand];
  const kopf = (
    <p className="text-sm text-muted">
      Anfrage von <span className="font-semibold text-foreground">{anfrage.name}</span>, eingegangen{" "}
      {formatDate(anfrage.createdAt)}
      {anfrage.studio ? ` · ${anfrage.studio.name}` : ""}
    </p>
  );

  if (anfrage.fortschritt === pruefung.stand) {
    return (
      <Rahmen>
        <div className="admin-panel flex flex-col items-center px-6 py-10 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-lime/15 text-accent">
            <CheckCircle2 size={24} aria-hidden />
          </span>
          <p className="mt-4 text-lg font-semibold">Eingetragen: {ziel}</p>
          <div className="mt-2">{kopf}</div>
          <AdminLink />
        </div>
      </Rahmen>
    );
  }

  if (anfrage.status === "CANCELLED" || !STAND_LINK_ERLAUBT_VON.includes(anfrage.fortschritt)) {
    return (
      <Rahmen>
        <Hinweis
          titel="Hier wurde nichts geändert"
          text={
            anfrage.status === "CANCELLED"
              ? "Die Anfrage ist storniert."
              : `Die Anfrage steht inzwischen auf „${FORTSCHRITT_LABEL[anfrage.fortschritt]}“. Ein Knopf aus der Tagesliste setzt sie nicht mehr zurück.`
          }
        >
          {kopf}
        </Hinweis>
      </Rahmen>
    );
  }

  return (
    <Rahmen>
      <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
        {kopf}
        <p className="mt-4 text-lg font-semibold">
          Stand auf „{ziel}“ setzen?
        </p>
        <p className="mt-1 text-sm text-muted">Bisher: {FORTSCHRITT_LABEL[anfrage.fortschritt]}</p>
        <form action={standPerLinkSetzen} className="mt-6">
          <input type="hidden" name="token" value={token} />
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-lime px-7 py-3 text-sm font-semibold text-on-lime"
          >
            Bestätigen
          </button>
        </form>
      </div>
    </Rahmen>
  );
}

function Rahmen({ children }: { children: React.ReactNode }) {
  return (
    <section className="py-16 sm:py-20">
      <Container className="max-w-xl">
        <h1 className="mb-6 text-2xl font-semibold">Stand eintragen</h1>
        {children}
      </Container>
    </section>
  );
}

function AdminLink() {
  return (
    <a
      href="/admin/bookings"
      className="mt-6 inline-flex min-h-11 items-center rounded-full border border-border px-5 py-2 text-sm font-semibold transition-colors hover:border-lime"
    >
      Zum Adminbereich
    </a>
  );
}

function Hinweis({ titel, text, children }: { titel: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="admin-panel flex flex-col items-center px-6 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface text-muted">
        <CircleAlert size={24} aria-hidden />
      </span>
      <p className="mt-4 text-lg font-semibold">{titel}</p>
      <p className="mt-2 max-w-sm text-sm text-muted">{text}</p>
      {children ? <div className="mt-3">{children}</div> : null}
      <AdminLink />
    </div>
  );
}
