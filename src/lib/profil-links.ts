/**
 * Verweise auf die eigenen Profile außerhalb der Seite (sameAs).
 * Suchmaschinen verbinden damit Webseite, Google-Profil und Netzwerke zu
 * einer Einheit. Nur geprüfte Adressen, nichts geraten.
 */

/** Weitere Profile (Verzeichnisse, Branchenbücher), erst eintragen, wenn sie live und von uns betreut sind. */
export const weitereProfile: string[] = [];

export function googleProfilUrl(placeId?: string | null): string | null {
  const id = placeId?.trim();
  if (!id || !/^[A-Za-z0-9_-]{10,}$/.test(id)) return null;
  return `https://www.google.com/maps/place/?q=place_id:${id}`;
}

export function sameAsLinks(social: Record<string, string>, placeId?: string | null): string[] {
  const alle = [...Object.values(social), ...weitereProfile];
  const google = googleProfilUrl(placeId);
  if (google) alle.push(google);
  return [...new Set(alle)];
}
