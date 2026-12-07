import type {
  Abrechnung, AbrechnungAuftrag, AbrechnungPosten, Auslage, Beteiligter, Bestellung, KostenArt,
  KostenPosten,
} from '../types'
import { herstellungFuer, herstellungEur } from './kosten'
import { dritteProNetzChf, inChf, saetze, steuerChf } from './kostensaetze'
import { abgeschlossen, bezahltAm } from './phasen'
import {
  abgerechneteAuslagen, zahlenFuer, type AbrechnungZahlen,
} from './pl'

/**
 * Die Finanzen ab 2027: Ufuk und Deniz zu zweit.
 *
 * WAS SICH GEAENDERT HAT. Bis 2026 legte Bora die Ware aus, und abgerechnet
 * wurde in zwei Toepfen (Ware mit Bora, Montage unter uns). Bora ist nicht
 * mehr dabei. Jetzt bezahlt einer von uns den Lieferanten - Netze, Versand,
 * Einfuhr -, und bekommt das beim Abrechnen zurueck. Was danach bleibt,
 * geht halbe-halbe. Montage ist kein eigener Posten mehr: Bei 50/50 hebt
 * sie sich auf, sie ist einfach Teil des Gewinns (Deniz, Dezember 2026).
 *
 * KEINE PAKETE MEHR. Gerechnet wird je Auftrag.
 *
 * Die alte Logik in pl.ts bleibt stehen: Die Kennzahlen unten auf der Seite
 * und die alten Abrechnungen rechnen weiter damit, und die App auch.
 */

/** Wer bei uns etwas bezahlen oder einkassieren kann. */
export const ZWEI: readonly Beteiligter[] = ['ufuk', 'deniz']

/** Die drei Zahlungen an den Lieferanten, die jeder Auftrag hat. */
export type LieferantArt = 'netze' | 'versand' | 'einfuhr'
export const LIEFERANT_ARTEN: readonly LieferantArt[] = ['netze', 'versand', 'einfuhr']

/**
 * Wie die drei als Kostenposten heissen. Die Arten gab es schon - so lesen
 * die Kennzahlen in pl.ts die neuen Posten ohne Umbau richtig.
 */
export const LIEFERANT_POSTEN: Record<LieferantArt, { id: string; art: KostenArt; inEur: boolean }> = {
  netze: { id: 'lf-netze', art: 'herstellung', inEur: true },
  versand: { id: 'lf-versand', art: 'lieferung', inEur: true },
  /* Einfuhrsteuer und Zoll kommen auf dem Bescheid in Franken - so wird es auch erfasst. */
  einfuhr: { id: 'lf-einfuhr', art: 'mwst', inEur: false },
}

/**
 * Bis zu diesem Tag abgeschlossene Auftraege gelten als abgerechnet, auch
 * wenn sie in keiner Abrechnung stehen. Deniz, 7.12.2026: Mit Bora ist
 * alles beglichen, alle Kunden haben bezahlt. Ohne diesen Stichtag stuenden
 * die Auftraege aus der Zeit vor den Abrechnungen fuer immer unter
 * "Laufend".
 */
export const STICHTAG_2026 = '2026-12-08T00:00:00.000Z'

function runde2(x: number): number {
  return Math.round(x * 100) / 100
}

export function netzZahl(b: Bestellung): number {
  return b.positionen.reduce((n, p) => n + p.menge, 0)
}

/* --- Die drei Reiter ---------------------------------------------------- */

export type FinanzReiter = 'laufend' | 'abgerechnet' | 'vorZusage'

const VOR_ZUSAGE = new Set(['neu', 'klaerung', 'offerte', 'zusage'])

/** Auftraege, die in einer ABGESCHLOSSENEN Abrechnung stehen. */
export function erledigtAbgerechnet(abrechnungen: Abrechnung[]): Set<string> {
  const raus = new Set<string>()
  for (const a of abrechnungen) {
    if (!a.erledigtAm) continue
    for (const x of a.auftraege) raus.add(x.bestellungId)
  }
  return raus
}

/** Auftraege in irgendeiner Abrechnung, auch im offenen Entwurf. */
export function inEinerAbrechnung(abrechnungen: Abrechnung[]): Set<string> {
  const raus = new Set<string>()
  for (const a of abrechnungen) for (const x of a.auftraege) raus.add(x.bestellungId)
  return raus
}

/**
 * In welchen Reiter ein Auftrag gehoert - oder in keinen.
 *
 * Abgesagtes erscheint nicht, und auch nicht, was von Hand aus der Rechnung
 * genommen wurde (Testdaten, Versehen).
 */
export function reiterFuer(b: Bestellung, erledigt: Set<string>): FinanzReiter | null {
  if (b.status === 'abgesagt' || b.ausserRechnung) return null
  if (VOR_ZUSAGE.has(b.status)) return 'vorZusage'
  if (erledigt.has(b.id)) return 'abgerechnet'
  if (abgeschlossen(b)) {
    const bezahlt = bezahltAm(b) ?? ''
    const geliefert = b.ausgeliefertAm ?? ''
    const fertig = bezahlt > geliefert ? bezahlt : geliefert
    if (fertig < STICHTAG_2026) return 'abgerechnet'
  }
  return 'laufend'
}

/* --- Kosten beim Lieferanten -------------------------------------------- */

export interface LieferantZeile {
  art: LieferantArt
  /** Der erfasste Posten, wenn schon bezahlt. */
  posten?: KostenPosten
  /** Die Schaetzung aus den Einstellungen, in Franken. */
  schaetzungChf: number
  /** Dieselbe Schaetzung in Euro, wo in Euro erfasst wird. */
  schaetzungEur?: number
}

/**
 * Die drei Zahlungen an den Lieferanten fuer einen Auftrag.
 *
 * GESCHAETZT WIRD MIT DEN AKTUELLEN SAETZEN. Bezahlt wird jetzt, also gilt,
 * was jetzt in den Einstellungen steht. Die Schaetzung ist nur der
 * Vorschlag im Dialog; zaehlen tut, was erfasst ist.
 */
export function lieferantZeilen(b: Bestellung): LieferantZeile[] {
  const f = saetze()
  const n = netzZahl(b)
  const netzeEur = runde2(b.positionen.reduce((s, p) => (
    p.breiteCm === undefined || p.hoeheCm === undefined
      ? s : s + herstellungEur(p.breiteCm, p.hoeheCm, p.netzart, p.rahmendicke, f) * p.menge
  ), 0))
  const netzeChf = herstellungFuer(b.positionen, f)
  const versandEur = runde2(f.versandProNetzEur * n)
  const schaetzung: Record<LieferantArt, { chf: number; eur?: number }> = {
    netze: { chf: netzeChf, eur: netzeEur },
    versand: { chf: inChf(versandEur, f), eur: versandEur },
    einfuhr: { chf: steuerChf(netzeChf, n, f) },
  }
  return LIEFERANT_ARTEN.map((art) => ({
    art,
    posten: (b.kosten ?? []).find((k) => k.id === LIEFERANT_POSTEN[art].id),
    schaetzungChf: schaetzung[art].chf,
    ...(schaetzung[art].eur !== undefined ? { schaetzungEur: schaetzung[art].eur } : {}),
  }))
}

/** Alle drei beim Lieferanten bezahlt (auch mit 0.- erfasst zaehlt). */
export function kostenBeglichen(b: Bestellung): boolean {
  return lieferantZeilen(b).every((z) => z.posten !== undefined)
}

/** Was eingegeben wurde, fuer einen der drei Posten. */
export interface LieferantEingabe {
  /** Euro bei Netzen und Versand, Franken bei der Einfuhr. Null = nicht bezahlt. */
  betrag: number | null
  traeger: Beteiligter
  am: string
  kommentar: string
}

/**
 * Die Kostenliste nach dem Dialog "Kosten begleichen".
 *
 * ERSETZT NUR DIE DREI EIGENEN POSTEN. Alles andere an der Liste - alte
 * Posten aus der Bora-Zeit, "weitere" - bleibt, wie es ist. Ein schon
 * zurueckbezahlter Posten (in einer abgeschlossenen Abrechnung) wird nicht
 * angefasst: Das Geld ist geflossen.
 */
export function kostenNachBegleichen(
  b: Bestellung,
  eingaben: Partial<Record<LieferantArt, LieferantEingabe>>,
  jetzt = new Date().toISOString(),
): KostenPosten[] {
  const f = saetze()
  let liste = [...(b.kosten ?? [])]
  for (const art of LIEFERANT_ARTEN) {
    const e = eingaben[art]
    if (!e) continue
    const { id, art: kostenArt, inEur } = LIEFERANT_POSTEN[art]
    const alt = liste.find((k) => k.id === id)
    if (alt?.bezahlt) continue
    liste = liste.filter((k) => k.id !== id)
    if (e.betrag === null) continue
    const betragChf = inEur ? inChf(e.betrag, f) : runde2(e.betrag)
    const kommentar = e.kommentar.trim()
    liste.push({
      id,
      art: kostenArt,
      betragChf,
      ...(inEur ? { betragEur: runde2(e.betrag) } : {}),
      traeger: e.traeger,
      am: e.am,
      ...(kommentar ? { kommentar } : {}),
      erfasstAm: alt?.erfasstAm ?? jetzt,
    })
  }
  return liste
}

/* --- Abrechnen ---------------------------------------------------------- */

/** Ob ein Auftrag fuers Abrechnen in Frage kommt, und was dabei passiert. */
export interface AbrechenStand {
  bestellung: Bestellung
  erloesChf: number
  /** Die Lieferantenkosten sind erfasst - sonst kann er nicht mit. */
  kostenBeglichen: boolean
  /** Noch nicht ausgeliefert: wird beim Abrechnen als ausgeliefert markiert. */
  nichtAusgeliefert: boolean
  /** Noch nicht als bezahlt vermerkt: wird beim Abrechnen als bezahlt markiert. */
  nichtBezahlt: boolean
}

/** Alle laufenden Auftraege, die in keiner Abrechnung stehen. */
export function abrechenbare(bestellungen: Bestellung[], abrechnungen: Abrechnung[]): AbrechenStand[] {
  const erledigt = erledigtAbgerechnet(abrechnungen)
  const drin = inEinerAbrechnung(abrechnungen)
  return bestellungen
    .filter((b) => reiterFuer(b, erledigt) === 'laufend' && !drin.has(b.id))
    .map((b) => ({
      bestellung: b,
      erloesChf: zahlenFuer(b).erloesChf,
      kostenBeglichen: kostenBeglichen(b),
      nichtAusgeliefert: !(b.status === 'ausliefern' && b.ausgeliefertAm),
      nichtBezahlt: !bezahltAm(b),
    }))
}

/** Betriebsausgaben, die noch in keiner Abrechnung stehen. */
export function offeneAuslagen(auslagen: Auslage[], abrechnungen: Abrechnung[]): Auslage[] {
  const schon = abgerechneteAuslagen(abrechnungen)
  /* Auch die schon von Hand als bezahlt markierten sind erledigt. */
  return auslagen.filter((a) => !schon.has(a.id) && !a.bezahlt)
}

/**
 * Die Zeilen einer Abrechnung aus dem, was angekreuzt ist.
 *
 * DIE BETEILIGUNG DRITTER traegt, wer einkassiert: Er hat das Geld und
 * zahlt sie aus. Steht in den Einstellungen null, gibt es die Zeile nicht.
 */
export function zweierEntwurf(
  auftraege: Bestellung[],
  auslagen: Auslage[],
  einkassiertVon: Beteiligter,
): { auftraege: AbrechnungAuftrag[]; posten: AbrechnungPosten[] } {
  const zeilen: AbrechnungAuftrag[] = []
  const posten: AbrechnungPosten[] = []
  for (const b of auftraege) {
    const z = zahlenFuer(b)
    zeilen.push({
      bestellungId: b.id,
      referenz: b.referenz,
      kunde: b.kunde.name,
      erloesChf: z.erloesChf,
      warenerloesChf: runde2(z.netzeChf - z.rabattChf),
      montageerloesChf: runde2(z.montageChf + z.anfahrtChf),
    })
    for (const l of lieferantZeilen(b)) {
      if (!l.posten) continue
      posten.push({
        bestellungId: b.id,
        postenId: l.posten.id,
        art: l.posten.art,
        kunde: b.kunde.name,
        betragChf: l.posten.betragChf,
        traeger: l.posten.traeger,
      })
    }
    const dritte = runde2(netzZahl(b) * dritteProNetzChf(saetze()))
    if (dritte > 0) {
      posten.push({
        bestellungId: b.id,
        postenId: `${b.id}-dritte`,
        art: 'weiteres',
        bezeichnung: 'Beteiligung Dritte',
        kunde: b.kunde.name,
        betragChf: dritte,
        traeger: einkassiertVon,
      })
    }
  }
  for (const a of auslagen) {
    posten.push({
      auslageId: a.id,
      postenId: a.id,
      art: 'auslage',
      bezeichnung: a.bezeichnung,
      betragChf: a.betragChf,
      traeger: a.traeger,
    })
  }
  return { auftraege: zeilen, posten }
}

/** Was unter dem Strich zwischen uns fliesst. */
export interface Ueberweisung {
  von: Beteiligter
  an: Beteiligter
  betragChf: number
}

/**
 * Die Summen einer Zweier-Abrechnung.
 *
 * ZUERST ZURUECK, DANN HALBE-HALBE. Wer etwas vorgeleistet hat, bekommt es
 * zurueck. Was dann bleibt, ist der Gewinn und wird geteilt - AUCH EIN
 * VERLUST. Die alte Rechnung schnitt einen negativen Topf bei null ab; dann
 * ging mehr hinaus, als hereinkam.
 *
 * Der halbe Rappen, wenn der Gewinn ungerade ist, bleibt bei dem, der
 * einkassiert hat - so geht das Blatt auf den Rappen auf.
 *
 * Die Felder heissen wie die der alten Abrechnung, damit dieselbe Ablage
 * und die Kennzahlen sie lesen koennen. Bora steht ueberall auf null.
 */
export function zweierZahlen(
  auftraege: AbrechnungAuftrag[],
  posten: AbrechnungPosten[],
  einkassiertVon: Beteiligter,
): AbrechnungZahlen {
  let erloesChf = 0
  let warenerloesChf = 0
  let montageerloesChf = 0
  for (const a of auftraege) {
    erloesChf = runde2(erloesChf + a.erloesChf)
    warenerloesChf = runde2(warenerloesChf + a.warenerloesChf)
    montageerloesChf = runde2(montageerloesChf + a.montageerloesChf)
  }
  const rueckzahlung: Record<Beteiligter, number> = { bora: 0, ufuk: 0, deniz: 0 }
  let warenkostenChf = 0
  let betriebskostenChf = 0
  for (const p of posten) {
    rueckzahlung[p.traeger] = runde2(rueckzahlung[p.traeger] + p.betragChf)
    if (p.art === 'auslage') betriebskostenChf = runde2(betriebskostenChf + p.betragChf)
    else warenkostenChf = runde2(warenkostenChf + p.betragChf)
  }
  const rueckzahlungChf = runde2(warenkostenChf + betriebskostenChf)
  const gewinnChf = runde2(erloesChf - rueckzahlungChf)

  const anderer: Beteiligter = einkassiertVon === 'ufuk' ? 'deniz' : 'ufuk'
  const halb = Math.trunc((gewinnChf / 2) * 100) / 100
  const anteile: Record<Beteiligter, number> = { bora: 0, ufuk: 0, deniz: 0 }
  anteile[anderer] = halb
  anteile[einkassiertVon] = runde2(gewinnChf - halb)

  const summe: Record<Beteiligter, number> = { bora: 0, ufuk: 0, deniz: 0 }
  for (const wer of ['bora', 'ufuk', 'deniz'] as Beteiligter[]) {
    summe[wer] = runde2(anteile[wer] + rueckzahlung[wer])
  }
  return {
    erloesChf,
    warenerloesChf,
    montageerloesChf,
    warenkostenChf,
    montagekostenChf: 0,
    betriebskostenChf,
    rueckzahlungChf,
    rueckzahlung,
    warengewinnChf: gewinnChf,
    montagegewinnChf: 0,
    verteilbarChf: gewinnChf,
    anteile,
    summe,
  }
}

/**
 * Wer wem wie viel ueberweist.
 *
 * Wer einkassiert hat, haelt das ganze Kundengeld. Dem anderen steht seine
 * Summe zu (Vorleistung plus halber Gewinn) - die ueberweist er ihm. Ist
 * sie negativ (Verlust, und der andere hat nichts vorgeleistet), geht das
 * Geld in die andere Richtung.
 */
export function ueberweisung(a: Pick<Abrechnung, 'summe' | 'einkassiertVon'>): Ueberweisung | null {
  const kasse = a.einkassiertVon ?? 'deniz'
  const anderer: Beteiligter = kasse === 'ufuk' ? 'deniz' : 'ufuk'
  const betrag = runde2(a.summe[anderer] ?? 0)
  if (betrag === 0) return null
  return betrag > 0
    ? { von: kasse, an: anderer, betragChf: betrag }
    : { von: anderer, an: kasse, betragChf: -betrag }
}
