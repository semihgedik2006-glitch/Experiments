import { getStudios, getFaqItems } from "@/lib/data";
import { siteConfig, siteTexte } from "@/lib/site-config";
import { legalConfig } from "@/lib/legal-config";
import type { Frage } from "@/lib/fragen";
import type { Sprache } from "@/lib/sprache";
import { pfad as sprachPfad } from "@/lib/i18n/pfade";
import { lokal } from "@/lib/i18n/lokal";
import { sameAsLinks } from "@/lib/profil-links";

/**
 * Strukturierte Daten (JSON-LD).
 *
 * Bisher hatte die Seite davon nichts. Für ein Studio mit festem Standort
 * ist das der größte Hebel bei Google: Adresse, Telefonnummer und
 * Öffnungszeiten landen damit direkt im Suchergebnis und in der Karte,
 * statt dass Google sie aus dem Fließtext raten muss.
 *
 * Alle Angaben stammen aus der Datenbank beziehungsweise aus der
 * Impressumskonfiguration - es wird nichts doppelt gepflegt und nichts
 * erfunden.
 */

function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      // Die Daten stammen ausschließlich aus der eigenen Datenbank, nicht
      // aus Nutzereingaben. Spitze Klammern werden dennoch entschärft,
      // damit ein Studioname mit "<" das Skript nicht beenden kann.
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}

/** Alle Standorte und Seiten verweisen auf diese eine Organisation. */
const ORGANISATION_ID = `${siteConfig.url}/#organisation`;

/**
 * Wandelt die frei gepflegten Öffnungszeiten in das von Google erwartete
 * Format um. Erkannt wird "Montag - Freitag: 08:00 - 21:00 Uhr" ebenso wie
 * "Samstag: 10:00 - 16:00 Uhr". Zeilen ohne Uhrzeit (etwa "Sonntag:
 * geschlossen") entfallen - eine fehlende Angabe ist besser als eine
 * falsche.
 */
const dayNames: Record<string, string> = {
  montag: "Monday",
  dienstag: "Tuesday",
  mittwoch: "Wednesday",
  donnerstag: "Thursday",
  freitag: "Friday",
  samstag: "Saturday",
  sonntag: "Sunday",
};
const dayOrder = Object.values(dayNames);

function parseOpeningHours(raw: string) {
  const result: { "@type": "OpeningHoursSpecification"; dayOfWeek: string[]; opens: string; closes: string }[] = [];

  for (const line of raw.split("\n")) {
    const times = line.match(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/);
    if (!times) continue;

    const daysPart = line.split(":")[0].toLowerCase();
    const found = Object.keys(dayNames).filter((d) => daysPart.includes(d));
    if (found.length === 0) continue;

    let days: string[];
    if (found.length === 2 && /[-–]/.test(daysPart)) {
      // Zeitspanne wie "Montag - Freitag": alle Tage dazwischen aufnehmen.
      const from = dayOrder.indexOf(dayNames[found[0]]);
      const to = dayOrder.indexOf(dayNames[found[1]]);
      days = from <= to ? dayOrder.slice(from, to + 1) : [dayNames[found[0]], dayNames[found[1]]];
    } else {
      days = found.map((d) => dayNames[d]);
    }

    result.push({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: days,
      opens: times[1].padStart(5, "0"),
      closes: times[2].padStart(5, "0"),
    });
  }

  return result;
}

/**
 * Das Studio als Ort - Adresse, Koordinaten, Öffnungszeiten, Profile.
 * Gehört auf Startseite, Studio- und Kontaktseite.
 */
export async function StudioJsonLd() {
  const studios = await getStudios();
  if (studios.length === 0) return null;

  const data = studios.map((studio) => ({
    "@context": "https://schema.org",
    // HealthClub ist die passende Unterart von LocalBusiness für ein
    // Trainingsstudio.
    "@type": "HealthClub",
    // Kennung und Adresse zeigen auf die Standortseite. Vorher verwiesen
    // alle vierzehn auf die Startseite - für Google war damit nicht
    // erkennbar, welche Seite zu welchem Standort gehört.
    "@id": `${siteConfig.url}/studio/${studio.slug}#studio`,
    name: studio.name,
    description: studio.intro?.trim() || siteConfig.description,
    url: `${siteConfig.url}/studio/${studio.slug}`,
    telephone: studio.phone,
    email: studio.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: studio.street,
      postalCode: studio.postalCode,
      addressLocality: studio.city,
      addressCountry: "DE",
    },
    ...(studio.latitude != null && studio.longitude != null
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: studio.latitude,
            longitude: studio.longitude,
          },
        }
      : {}),
    openingHoursSpecification: parseOpeningHours(studio.openingHours),
    parentOrganization: { "@id": ORGANISATION_ID },
    sameAs: sameAsLinks(siteConfig.social, studio.googlePlaceId),
    ...(legalConfig.vatId ? { vatID: legalConfig.vatId } : {}),
  }));

  return <JsonLd data={data.length === 1 ? data[0] : data} />;
}

/**
 * Ein einzelner Standort auf seiner eigenen Seite.
 *
 * Unterschied zu StudioJsonLd: Dort steht eine Liste aller Standorte, und
 * alle verweisen auf die Startadresse. Hier steht genau ein Ort, und seine
 * "url" zeigt auf diese Seite - erst dadurch weiß Google, welche Adresse zu
 * welchem Studio gehört. Dazu die Brotkrumen, damit im Suchergebnis
 * "Startseite › Standorte › Köln Nippes" statt der nackten Adresse steht.
 */
export function StandortJsonLd({
  studio,
  sprache = "de",
}: {
  sprache?: Sprache;
  studio: {
    introEn?: string | null;
    googlePlaceId?: string | null;
    id: string;
    slug: string;
    name: string;
    street: string;
    postalCode: string;
    city: string;
    phone: string;
    email: string;
    openingHours: string;
    intro: string | null;
    latitude: number | null;
    longitude: number | null;
  };
}) {
  // Kennung und Adresse bleiben die der deutschen Standortseite: Es ist
  // derselbe Ort, nur die Seite darüber gibt es zweimal.
  const url = `${siteConfig.url}/studio/${studio.slug}`;
  const seite = `${siteConfig.url}${sprachPfad(sprache, `/studio/${studio.slug}`)}`;
  const en = sprache === "en";

  return (
    <JsonLd
      data={[
        {
          "@context": "https://schema.org",
          "@type": "HealthClub",
          "@id": `${url}#studio`,
          name: studio.name,
          description: lokal(sprache, studio.intro, studio.introEn)?.trim() || siteTexte[sprache].description,
          url,
          telephone: studio.phone,
          email: studio.email,
          address: {
            "@type": "PostalAddress",
            streetAddress: studio.street,
            postalCode: studio.postalCode,
            addressLocality: studio.city,
            addressCountry: "DE",
          },
          ...(studio.latitude != null && studio.longitude != null
            ? {
                geo: {
                  "@type": "GeoCoordinates",
                  latitude: studio.latitude,
                  longitude: studio.longitude,
                },
              }
            : {}),
          openingHoursSpecification: parseOpeningHours(studio.openingHours),
          parentOrganization: { "@id": ORGANISATION_ID },
          sameAs: sameAsLinks(siteConfig.social, studio.googlePlaceId),
          ...(legalConfig.vatId ? { vatID: legalConfig.vatId } : {}),
        },
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: en ? "Home" : "Startseite", item: `${siteConfig.url}${en ? "/en" : ""}` },
            { "@type": "ListItem", position: 2, name: en ? "Studios" : "Standorte", item: `${siteConfig.url}${sprachPfad(sprache, "/studio")}` },
            { "@type": "ListItem", position: 3, name: studio.name, item: seite },
          ],
        },
      ]}
    />
  );
}

/**
 * Die Website selbst.
 *
 * Bewusst ohne SearchAction: Dafür bräuchte es eine Ergebnisseite mit einer
 * eigenen Adresse. Die Suche läuft hier aber nur über ein Overlay, ein
 * Suchbegriff lässt sich also nicht verlinken. Google die Angabe trotzdem
 * zu melden, würde Besucher auf eine Seite schicken, die den Suchbegriff
 * ignoriert.
 */
export function WebsiteJsonLd({ sprache = "de" }: { sprache?: Sprache }) {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: siteConfig.name,
        url: sprache === "en" ? `${siteConfig.url}/en` : siteConfig.url,
        inLanguage: sprache === "en" ? "en" : "de-DE",
        publisher: { "@id": ORGANISATION_ID },
      }}
    />
  );
}

/**
 * Wir als Unternehmen: Name, Logo, Einzugsgebiet, Zahl der Studios.
 *
 * Damit Suchmaschinen und KI-Assistenten die vierzehn Standorte einem
 * Anbieter zuordnen können - jeder Standort verweist über
 * parentOrganization hierher.
 *
 * Die DtGV-Auszeichnung steht bewusst NICHT als "award" darin: Sie gilt
 * der Marke Körperformen, nicht diesem Partner (siehe @/lib/auszeichnung).
 * Auf den Seiten steht sie mit genau diesem Zusatz - in den Daten fehlt
 * der Platz für den Zusatz.
 */
export async function OrganisationJsonLd() {
  const studios = await getStudios().catch(() => []);
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "Organization",
        "@id": ORGANISATION_ID,
        name: siteConfig.name,
        url: siteConfig.url,
        logo: `${siteConfig.url}/logo-light.svg`,
        description: siteConfig.claim,
        areaServed: { "@type": "City", name: "Köln" },
        email: siteConfig.contact.email,
        telephone: siteConfig.contact.phone,
        sameAs: sameAsLinks(siteConfig.social),
        ...(studios.length > 0
          ? { subOrganization: studios.map((s) => ({ "@id": `${siteConfig.url}/studio/${s.slug}#studio` })) }
          : {}),
      }}
    />
  );
}

/** Brotkrumen - im Suchergebnis steht dann der Pfad statt der nackten Adresse. */
export function BrotkrumenJsonLd({
  pfad,
  sprache = "de",
}: {
  /** Deutsche Adressen - auf Englisch werden sie übersetzt. */
  pfad: { name: string; href: string }[];
  sprache?: Sprache;
}) {
  const start = sprache === "en" ? { name: "Home", href: "/en" } : { name: "Startseite", href: "" };
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [start, ...pfad.map((p) => ({ ...p, href: p.href && sprachPfad(sprache, p.href) }))].map(
          (p, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: p.name,
            item: `${siteConfig.url}${p.href}`,
          }),
        ),
      }}
    />
  );
}

/**
 * Eine Fragen-Seite: die Frage mit ihrer kurzen Antwort. Die Antwort steht
 * im selben Wortlaut oben auf der Seite.
 */
export function FrageJsonLd({ frage }: { frage: Frage }) {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: frage.frage,
            acceptedAnswer: { "@type": "Answer", text: frage.antwort },
          },
        ],
      }}
    />
  );
}

/** Eine Liste Fragen mit Antworten, so wie sie sichtbar auf der Seite stehen. */
export function FragenJsonLd({ fragen }: { fragen: { frage: string; antwort: string }[] }) {
  if (fragen.length === 0) return null;
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: fragen.map((f) => ({
          "@type": "Question",
          name: f.frage,
          acceptedAnswer: { "@type": "Answer", text: f.antwort },
        })),
      }}
    />
  );
}

/**
 * Die häufigen Fragen. Sie stehen ohnehin schon auf mehreren Seiten - so
 * können sie zusätzlich aufklappbar im Suchergebnis erscheinen.
 */
export async function FaqJsonLd({ sprache = "de" }: { sprache?: Sprache }) {
  const items = await getFaqItems();
  if (items.length === 0) return null;

  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: items.map((item) => ({
          "@type": "Question",
          name: lokal(sprache, item.question, item.questionEn),
          acceptedAnswer: { "@type": "Answer", text: lokal(sprache, item.answer, item.answerEn) },
        })),
      }}
    />
  );
}

/** Ein einzelner Blogbeitrag. */
export function ArticleJsonLd({
  title,
  description,
  slug,
  publishedAt,
  updatedAt,
  sprache = "de",
}: {
  sprache?: Sprache;
  title: string;
  description: string;
  slug: string;
  publishedAt: Date | null;
  updatedAt: Date;
}) {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        headline: title,
        description,
        inLanguage: sprache === "en" ? "en" : "de-DE",
        mainEntityOfPage: `${siteConfig.url}${sprachPfad(sprache, `/blog/${slug}`)}`,
        ...(publishedAt ? { datePublished: publishedAt.toISOString() } : {}),
        dateModified: updatedAt.toISOString(),
        author: { "@id": ORGANISATION_ID },
        publisher: { "@id": ORGANISATION_ID },
      }}
    />
  );
}
