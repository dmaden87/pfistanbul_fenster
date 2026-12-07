import { kostenConfig } from '../data/kostenConfig'
import type { BestellPosition, Kostensaetze } from '../types'
import { inChf, saetze, satzSchluessel, versandProNetzChf } from './kostensaetze'

/**
 * Was uns ein Netz kostet – die Gegenseite zu src/lib/estimate.ts.
 *
 * Dort wird der VERKAUFSPREIS gerechnet - aus diesen Kosten plus Marge.
 * Hier geht es um den EINKAUF, und der folgt seit Oktober 2026 der
 * Vereinbarung mit Bora: Flaeche mal Satz je Rahmendicke. Die Begruendung
 * und die Geschichte der abgeloesten Umfangformel stehen in
 * src/data/kostenConfig.ts.
 *
 * DIESE ZAHLEN SIND SCHAETZUNGEN. Sie belegen die Eingabefelder vor, damit
 * man nicht bei null anfaengt. Was tatsaechlich bezahlt wurde, traegt der
 * Mensch ein und ueberschreibt sie damit – wie beim Verkaufspreis im
 * Angebot. Eine Schaetzung, die sich als Tatsache ausgibt, ist in einer
 * Erfolgsrechnung das Schlimmste.
 */

function runde2(x: number): number {
  return Math.round(x * 100) / 100
}

/** Flaeche in Quadratmetern. */
export function flaecheM2(breiteCm: number, hoeheCm: number): number {
  return (breiteCm / 100) * (hoeheCm / 100)
}

/**
 * Umfang in Metern. Zwei mal Breite plus Hoehe – die Rahmenlaenge.
 *
 * GEHT NICHT MEHR IN DEN PREIS EIN. Bora rechnete erkennbar nach Umfang,
 * solange er Stueck fuer Stueck offerierte; seit der m2-Vereinbarung ist das
 * Geschichte. Die Funktion bleibt, weil das Mass fuer die Fertigung
 * weiterhin etwas aussagt - nur rechnet niemand mehr damit.
 */
export function umfangM(breiteCm: number, hoeheCm: number): number {
  return 2 * (breiteCm / 100 + hoeheCm / 100)
}

/**
 * Der m2-Satz fuer Rahmen und Gewebe, in Euro - aus den Einstellungen.
 *
 * SEIT DEZEMBER 2026 WIEDER JE RAHMEN UND GEWEBE. Bis dahin kosteten beide
 * Rahmen gleich viel; die Einstellungen kennen vier Kombinationen, damit ein
 * neuer Lieferant anders rechnen darf, ohne dass es dafuer ein Release
 * braucht. Die Fassung "Stand 2026" traegt fuer beide Rahmen denselben Satz.
 *
 * ALTEINTRAEGE TRAGEN KEINE NETZART. Sie mit dem Normalsatz zu rechnen ist
 * richtig: Es gab nur ein Gewebe, und das war das gewoehnliche. Ein Fehler
 * waere es, daraus null zu machen - dann stuende ein Auftrag ohne
 * Warenkosten in der Marge.
 */
export function satzEur(netzart?: string, rahmendicke?: string, f: Kostensaetze = saetze()): number {
  return f.proM2Eur[satzSchluessel(rahmendicke, netzart)]
}

/**
 * Was der Lieferant fuer ein Netz dieser Groesse verlangt, in Euro:
 * Flaeche mal Satz. Der Umfang geht nicht ein - die Geschichte dazu steht
 * in src/data/kostenConfig.ts.
 */
export function herstellungEur(
  breiteCm: number, hoeheCm: number, netzart?: string, rahmendicke?: string, f: Kostensaetze = saetze(),
): number {
  if (!(breiteCm > 0) || !(hoeheCm > 0)) return 0
  return runde2(flaecheM2(breiteCm, hoeheCm) * satzEur(netzart, rahmendicke, f))
}

/** Dasselbe in Franken, zum hinterlegten Kurs. */
export function herstellungChf(
  breiteCm: number, hoeheCm: number, netzart?: string, rahmendicke?: string, f: Kostensaetze = saetze(),
): number {
  return inChf(herstellungEur(breiteCm, hoeheCm, netzart, rahmendicke, f), f)
}

/**
 * Was die Netze einer Bestellung zusammen kosten, in Franken.
 *
 * Katalognetze zaehlen gleich wie Sondermasse: Auch sie kommen von Bora und
 * kosten ihn Rahmen und Gewebe.
 *
 * FEHLEN DIE MASSE, LIEFERT DIE POSITION NICHTS. Bei Katalogzeilen aus der
 * Anfangszeit stehen sie nicht am Datensatz, und geraten waere schlimmer als
 * gefehlt: Eine erfundene Zahl sieht aus wie eine gemessene. Die Luecke
 * faellt in der Auswertung auf, die Erfindung nicht.
 */
export function herstellungFuer(positionen: BestellPosition[], f: Kostensaetze = saetze()): number {
  let summe = 0
  for (const p of positionen) {
    if (p.breiteCm === undefined || p.hoeheCm === undefined) continue
    summe += herstellungChf(p.breiteCm, p.hoeheCm, p.netzart, p.rahmendicke, f) * p.menge
  }
  return runde2(summe)
}

/**
 * Einfuhrsteuer auf dem Warenwert.
 *
 * Nur auf die Ware, nicht auf die Fracht und nicht auf unsere Montage. Wir
 * sind nicht mehrwertsteuerpflichtig, also gibt es keinen Vorsteuerabzug:
 * Die Steuer bleibt als Kosten stehen.
 */
/*
 * DIE STEUER DER FASSUNG "STAND 2026". Heute rechnet steuerChf() in
 * src/lib/kostensaetze.ts mit dem Betrag aus den Einstellungen; diese hier
 * bleibt fuer Auftraege, die Fracht und Zoll noch einzeln erfasst haben,
 * und fuer die Drucksachen in bau/.
 */
export function einfuhrsteuerChf(warenwertChf: number): number {
  return runde2(warenwertChf * kostenConfig.einfuhrsteuer)
}

/**
 * Die Fracht fuer eine Anzahl Netze, in Franken.
 *
 * NACH STUECK, NICHT NACH GROESSE. Die Fracht faellt je Sendung an; was ein
 * einzelnes Netz daran traegt, laesst sich nur verteilen. Die Pauschale in
 * src/data/kostenConfig.ts ist der gemessene Schnitt einer echten Sendung
 * ueber verschiedene Groessen.
 */
export function frachtChf(netzZahl: number, f: Kostensaetze = saetze()): number {
  if (!(netzZahl > 0)) return 0
  return runde2(netzZahl * versandProNetzChf(f))
}
