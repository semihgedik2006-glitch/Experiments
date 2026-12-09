import type { Sprache } from "@/lib/sprache";

/**
 * Wie eine Einheit abläuft und wann wir auf EMS verzichten.
 *
 * Beides stand bisher nur auf /ems-training. Gebraucht wird es aber auch
 * dort, wo tatsächlich gebucht wird - wer einen Herzschrittmacher trägt,
 * soll das vor dem Absenden lesen und nicht zwei Seiten weiter.
 *
 * Deshalb hier und nicht zweimal im Quelltext: Zwei Fassungen desselben
 * Ablaufs laufen mit der Zeit auseinander, und dann stimmt eine von
 * beiden nicht mehr.
 */

export type Schritt = {
  step: string;
  text: string;
  duration: string;
  /** Echtes Foto aus einem Körperformen-Studio (public/bilder/studio). */
  foto?: { src: string; alt: string };
};

export const ABLAUF_EINHEIT: Schritt[] = [
  {
    step: "Check-in & Gesundheitscheck",
    text: "Beim ersten Besuch klären wir deine Ziele und deinen Gesundheitszustand - damit das Training sicher zu dir passt.",
    duration: "5 Min",
    foto: { src: "/bilder/studio/team-begruessung.jpg", alt: "Zwei Körperformen-Trainer begrüßen einen Kunden im EMS-Anzug im Studio." },
  },
  {
    step: "Funktionswäsche & Weste anlegen",
    text: "Du bekommst Funktionsunterwäsche von uns. Die Trainerin legt dir die EMS-Weste an und verbindet sie mit dem Impulsgerät.",
    duration: "5 Min",
    foto: { src: "/bilder/studio/weste-angelegt.jpg", alt: "Ein Kunde im angelegten EMS-Anzug zeigt den Daumen nach oben, neben ihm sein Trainer." },
  },
  {
    step: "Impulse einstellen",
    text: "Jede Muskelgruppe wird einzeln angesteuert und individuell dosiert - du bestimmst mit, was sich gut anfühlt.",
    duration: "3 Min",
    foto: { src: "/bilder/studio/training-mit-trainer.jpg", alt: "Ein Trainer macht eine Übung vor, der Kunde im EMS-Anzug macht sie mit, daneben das EMS-Gerät." },
  },
  {
    step: "Das Training",
    text: "Einfache Übungen wie Kniebeugen oder Ausfallschritte - die Impulse kommen zu jeder Bewegung dazu.",
    duration: "20 Min",
    foto: { src: "/bilder/studio/training-ausfallschritt.jpg", alt: "Eine Trainerin und ein Kunde im EMS-Anzug im Ausfallschritt." },
  },
  {
    step: "Cool-down & Feedback",
    text: "Lockeres Ausklingen mit Entspannungsimpulsen, danach kurzes Feedback und Planung der nächsten Einheit.",
    duration: "5 Min",
    foto: { src: "/bilder/studio/high-five-trainer.jpg", alt: "Ein Trainer und ein Kunde im EMS-Anzug geben sich nach dem Training ein High Five." },
  },
];

export const ABLAUF_ERSTER_TERMIN: Schritt[] = [
  {
    step: "Kennenlernen & Gespräch",
    text: "Wir sprechen über deine Ziele, deine Wünsche und mögliche Einschränkungen - damit das Training sicher zu dir passt.",
    duration: "17 Min",
    foto: { src: "/bilder/studio/team-begruessung.jpg", alt: "Zwei Körperformen-Trainer begrüßen einen Kunden im EMS-Anzug im Studio." },
  },
  ABLAUF_EINHEIT[1],
  ABLAUF_EINHEIT[2],
  ABLAUF_EINHEIT[3],
  {
    step: "Feedback & Ausblick",
    text: "Lockeres Ausklingen, dann sprechen wir darüber, wie es sich angefühlt hat, beantworten deine Fragen und schauen, wie es für dich weitergeht.",
    duration: "15 Min",
    foto: { src: "/bilder/studio/high-five-trainer.jpg", alt: "Ein Trainer und ein Kunde im EMS-Anzug geben sich nach dem Training ein High Five." },
  },
];

/**
 * Fälle, in denen grundsätzlich nicht trainiert wird.
 *
 * Das ist keine Werbung und keine Beratung, sondern eine Abgrenzung - sie
 * steht deshalb überall im selben Wortlaut. Abgefragt wird sie bewusst
 * nirgends über ein Formular: Angaben zur Gesundheit sind besonders
 * geschützte Daten nach Art. 9 DSGVO (siehe src/lib/ziel.ts). Das Gespräch
 * darüber führt das Studio vor Ort.
 */
export const GEGENANZEIGEN: string[] = [
  "Herzschrittmacher oder andere elektronische Implantate",
  "Schwangerschaft",
  "Akute Erkrankungen, Fieber oder Infekte",
  "Epilepsie",
  "Schwere neurologische Erkrankungen",
  "Akute Thrombose",
];

/* ------------------------------------------------------------ Englisch */

export const ABLAUF_EINHEIT_EN: Schritt[] = [
  {
    step: "Check-in & health check",
    text: "On your first visit we talk about your goals and your health - so the training suits you safely.",
    duration: "5 min",
    foto: { src: "/bilder/studio/team-begruessung.jpg", alt: "Two Körperformen trainers welcome a client in an EMS suit at the studio." },
  },
  {
    step: "Functional underwear & vest",
    text: "We give you functional underwear. Your trainer puts the EMS vest on you and connects it to the impulse device.",
    duration: "5 min",
    foto: { src: "/bilder/studio/weste-angelegt.jpg", alt: "A client wearing the EMS suit gives a thumbs up, his trainer next to him." },
  },
  {
    step: "Setting the impulses",
    text: "Each muscle group is controlled and dosed individually - you have a say in what feels good.",
    duration: "3 min",
    foto: { src: "/bilder/studio/training-mit-trainer.jpg", alt: "A trainer demonstrates an exercise, the client in an EMS suit follows, the EMS device next to them." },
  },
  {
    step: "The training",
    text: "Simple exercises like squats or lunges - the impulses are added to every movement.",
    duration: "20 min",
    foto: { src: "/bilder/studio/training-ausfallschritt.jpg", alt: "A trainer and a client in an EMS suit doing a lunge." },
  },
  {
    step: "Cool-down & feedback",
    text: "A relaxed finish with gentle impulses, then quick feedback and planning your next session.",
    duration: "5 min",
    foto: { src: "/bilder/studio/high-five-trainer.jpg", alt: "A trainer and a client in an EMS suit high-five after the session." },
  },
];

export const ABLAUF_ERSTER_TERMIN_EN: Schritt[] = [
  {
    step: "Getting to know you",
    text: "We talk about your goals, your wishes and any limitations - so the training suits you safely.",
    duration: "17 min",
    foto: { src: "/bilder/studio/team-begruessung.jpg", alt: "Two Körperformen trainers welcome a client in an EMS suit at the studio." },
  },
  ABLAUF_EINHEIT_EN[1],
  ABLAUF_EINHEIT_EN[2],
  ABLAUF_EINHEIT_EN[3],
  {
    step: "Feedback & next steps",
    text: "A relaxed finish, then we talk about how it felt, answer your questions and look at what comes next for you.",
    duration: "15 min",
    foto: { src: "/bilder/studio/high-five-trainer.jpg", alt: "A trainer and a client in an EMS suit high-five after the session." },
  },
];

export const GEGENANZEIGEN_EN: string[] = [
  "Pacemakers or other electronic implants",
  "Pregnancy",
  "Acute illness, fever or infections",
  "Epilepsy",
  "Serious neurological conditions",
  "Acute thrombosis",
];

export function ablaufEinheit(sprache: Sprache): Schritt[] {
  return sprache === "en" ? ABLAUF_EINHEIT_EN : ABLAUF_EINHEIT;
}

export function ablaufErsterTermin(sprache: Sprache): Schritt[] {
  return sprache === "en" ? ABLAUF_ERSTER_TERMIN_EN : ABLAUF_ERSTER_TERMIN;
}

export function gegenanzeigen(sprache: Sprache): string[] {
  return sprache === "en" ? GEGENANZEIGEN_EN : GEGENANZEIGEN;
}
