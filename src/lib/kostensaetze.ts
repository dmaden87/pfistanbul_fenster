import { STAND_2026 } from '../data/kostenConfig'
import type { Kostensaetze, SatzSchluessel } from '../types'

/**
 * Die Kostensaetze, die gerade gelten - und die, die frueher galten.
 *
 * WARUM EIN SPEICHER IM MODUL UND KEIN ARGUMENT UEBERALL. Die Kosten werden
 * an vielen Stellen synchron gerechnet: im Preisrechner der Webseite, in der
 * Offerte, in der Erfolgsrechnung. Die Saetze kommen aber vom Server, also
 * spaeter. Statt jede dieser Funktionen asynchron zu machen, liegen die
 * Fassungen hier; wer sie geladen hat, setzt sie, und wer rechnet, liest
 * sie. Bis sie da sind, gilt STAND_2026 - genau das, was vorher im Code
 * stand. Die vorgerenderte Seite rechnet damit und bleibt gueltig, bis die
 * Seite die gespeicherten Saetze nachgeladen hat.
 *
 * React erfaehrt von einem Wechsel ueber `abonnieren` (useSyncExternalStore).
 */

export const SATZ_SCHLUESSEL: readonly SatzSchluessel[] = [
  '1.8|normal',
  '1.8|engmaschig',
  '2.8|normal',
  '2.8|engmaschig',
]

/** Nach Datum aufsteigend; die eingebaute Fassung steht immer zuerst. */
let fassungen: Kostensaetze[] = [STAND_2026]
const zuhoerer = new Set<() => void>()

function runde2(x: number): number {
  return Math.round(x * 100) / 100
}

/** Eine Zahl >= 0 mit hoechstens zwei Stellen, oder null, wenn sie nicht taugt. */
function betrag(wert: unknown): number | null {
  const n = typeof wert === 'string' ? Number(wert.replace(',', '.')) : wert
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > 100000) return null
  return runde2(n)
}

/**
 * Prueft eine Fassung, wie sie vom Server oder aus dem Formular kommt.
 *
 * Fehlt ein Wert oder ist er unbrauchbar, wird die ganze Fassung verworfen
 * und nicht etwa mit null weitergerechnet: Ein Satz von null liesse jedes
 * Netz gratis erscheinen, und das faellt in einer Marge niemandem auf.
 */
export function fassungPruefen(roh: unknown): Kostensaetze | null {
  if (!roh || typeof roh !== 'object') return null
  const r = roh as Record<string, unknown>
  const gueltigAb = typeof r.gueltigAb === 'string' && !Number.isNaN(Date.parse(r.gueltigAb)) ? r.gueltigAb : null
  const m2 = (r.proM2Eur ?? {}) as Record<string, unknown>
  const proM2Eur = {} as Record<SatzSchluessel, number>
  for (const s of SATZ_SCHLUESSEL) {
    const n = betrag(m2[s])
    if (n === null || n === 0) return null
    proM2Eur[s] = n
  }
  const eurChf = betrag(r.eurChf)
  const versandProNetzEur = betrag(r.versandProNetzEur)
  const steuerProNetzChf = betrag(r.steuerProNetzChf)
  const dritteProNetzEur = betrag(r.dritteProNetzEur ?? 0)
  if (!gueltigAb || !eurChf || versandProNetzEur === null || steuerProNetzChf === null || dritteProNetzEur === null) {
    return null
  }
  return { gueltigAb, proM2Eur, eurChf, versandProNetzEur, steuerProNetzChf, dritteProNetzEur }
}

/** Setzt die gespeicherten Fassungen. Unbrauchbare werden still uebergangen. */
export function fassungenSetzen(gespeichert: unknown[]): void {
  const gut = gespeichert
    .map(fassungPruefen)
    .filter((f): f is Kostensaetze => f !== null)
    .sort((a, b) => (a.gueltigAb < b.gueltigAb ? -1 : a.gueltigAb > b.gueltigAb ? 1 : 0))
  fassungen = [STAND_2026, ...gut]
  for (const z of zuhoerer) z()
}

/** Fuer Tests: zurueck auf den eingebauten Stand. */
export function fassungenZuruecksetzen(): void {
  fassungenSetzen([])
}

export function alleFassungen(): readonly Kostensaetze[] {
  return fassungen
}

/** Ist im Admin schon eine Fassung gespeichert worden? */
export function eigeneFassungVorhanden(): boolean {
  return fassungen.length > 1
}

/**
 * Die Fassung, die zu einem Zeitpunkt galt - ohne Zeitpunkt die aktuelle.
 *
 * Die aktuelle ist die juengste, auch wenn ihr Datum in der Zukunft
 * laege: Wer heute speichert, meint ab jetzt.
 */
export function saetze(am?: string): Kostensaetze {
  if (!am) return fassungen[fassungen.length - 1]
  let treffer = fassungen[0]
  for (const f of fassungen) if (f.gueltigAb <= am) treffer = f
  return treffer
}

export function abonnieren(zuhoeren: () => void): () => void {
  zuhoerer.add(zuhoeren)
  return () => zuhoerer.delete(zuhoeren)
}

/* --- Rechnen mit einer Fassung ---------------------------------------------- */

/**
 * Welcher m²-Satz fuer ein Netz gilt.
 *
 * ALTWERTE FALLEN AUF DEN NAECHSTEN HEUTIGEN WERT. Der fruehere 1.5er-Rahmen
 * ist der heutige schmale 1.8er; ein freier Text oder eine fehlende Angabe
 * ist der gewoehnliche 2.8er. Ein fehlendes Gewebe ist das normale - es gab
 * lange nur dieses eine.
 */
export function satzSchluessel(rahmendicke?: string, netzart?: string): SatzSchluessel {
  const rahmen = rahmendicke === '1.8' || rahmendicke === '1.5' ? '1.8' : '2.8'
  const gewebe = netzart === 'engmaschig' ? 'engmaschig' : 'normal'
  return `${rahmen}|${gewebe}` as SatzSchluessel
}

export function inChf(eur: number, f: Kostensaetze = saetze()): number {
  return runde2(eur * f.eurChf)
}

/** Versand je Netz in Franken. */
export function versandProNetzChf(f: Kostensaetze = saetze()): number {
  return f.alt ? f.alt.versandProNetzChf : inChf(f.versandProNetzEur, f)
}

/**
 * Einfuhrsteuer fuer ein Netz in Franken.
 *
 * Heute ein fester Betrag je Netz. In der Fassung "Stand 2026" ein Anteil am
 * Warenwert - deshalb braucht die Funktion den Warenwert, auch wenn die
 * heutigen Fassungen ihn nicht anschauen.
 */
export function steuerChf(warenwertChf: number, netzZahl: number, f: Kostensaetze = saetze()): number {
  if (f.alt) return runde2(warenwertChf * f.alt.steuerAnteilWare)
  if (!(netzZahl > 0)) return 0
  return runde2(netzZahl * f.steuerProNetzChf)
}

/** Fixbetrag fuer Dritte je Netz, in Franken. */
export function dritteProNetzChf(f: Kostensaetze = saetze()): number {
  return inChf(f.dritteProNetzEur, f)
}
