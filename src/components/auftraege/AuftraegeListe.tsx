import { useEffect, useState } from 'react'
import type { Bestellung } from '../../types'
import { formatChf } from '../../lib/format'
import { knoepfe, type KartenKnopf } from '../../lib/aktionen'
import {
  ABSCHNITTE,
  abgeschlossen,
  bezahltAm,
  nachAbschnitt,
  netzZahl,
  phasenEntfallen,
  tageSeit,
  zahlungAusstehend,
  type Abschnitt,
} from '../../lib/phasen'
import { grundText } from '../admin/hilfen'
import type { AdminTexte } from '../admin/sprache'
import { fuelle, useSprache } from '../admin/sprache'

/**
 * Was ein Menuepunkt ausloest. Die Schritte im Ablauf kommen unveraendert
 * aus `knoepfe()` (src/lib/aktionen.ts), damit Liste, alte Karte und App
 * dieselben Wege kennen; alles andere oeffnet ein Fenster oder ein Blatt.
 */
export type MenueAktion =
  | { art: 'schritt'; knopf: KartenKnopf }
  | { art: 'kunde' | 'netze' | 'ablauf' | 'notiz' | 'absagen' | 'loeschen' | 'bewertung' }
  | { art: 'offerte' | 'anfrageBlatt' | 'bestellBlatt' | 'quittung' }

type Reiter = 'laufend' | 'archiv'

const LAUFEND = ABSCHNITTE.filter((a) => a !== 'archiv')

/** Nach so vielen Tagen in derselben Phase wird der naechste Schritt rot. */
const ZU_LANGE: Partial<Record<Abschnitt, number>> = { neu: 2, klaerung: 7, offerte: 5, zusage: 7, bestellen: 3 }

function phasenTitel(a: Abschnitt, t: AdminTexte): string {
  return {
    neu: t.phaseNeu,
    klaerung: t.phaseKlaerung,
    offerte: t.phaseOfferte,
    zusage: t.phaseZusage,
    bestellen: t.phaseBestellen,
    bora: t.phaseBora,
    ausliefern: t.phaseAusliefern,
    archiv: t.phaseArchiv,
  }[a]
}

/** Ein kurzer Satz, was als Naechstes zu tun ist – die Spalte, nach der man arbeitet. */
function naechsterSchritt(b: Bestellung, a: Abschnitt, t: AdminTexte): string {
  switch (a) {
    case 'neu':
      return phasenEntfallen(b) ? t.aNaechstNeuKatalog : t.aNaechstNeu
    case 'klaerung':
      return t.aNaechstKlaerung
    case 'offerte':
      return b.preiseFestgelegtAm ? t.aNaechstOfferteRaus : t.aNaechstOfferte
    case 'zusage':
      return t.aNaechstZusage
    case 'bestellen':
      return zahlungAusstehend(b) ? t.aZahlungOffen : t.aNaechstBestellen
    case 'bora':
      if (!b.versandAm) return t.aNaechstLieferant
      return b.sendungsnummer ? `${t.aNaechstUnterwegs} · ${b.sendungsnummer}` : t.aNaechstUnterwegs
    case 'ausliefern':
      if (!b.ausgeliefertAm && !bezahltAm(b)) return t.aNaechstAusliefern
      return b.ausgeliefertAm ? t.aNaechstKassieren : t.aNaechstUebergeben
    case 'archiv':
      return b.status === 'abgesagt' ? `${t.aAbgesagt} · ${grundText(b.absageGrund, t)}` : t.aErledigt
  }
}

function seit(n: number | null, t: AdminTexte): string {
  if (n === null) return ''
  return fuelle(n === 1 ? t.aTag : t.aTage, { n })
}

function passt(b: Bestellung, suche: string): boolean {
  if (!suche) return true
  const s = suche.toLowerCase()
  return [b.kunde.name, b.referenz, b.id, b.kunde.telefon, b.kunde.email, b.kunde.ort]
    .some((x) => (x ?? '').toLowerCase().includes(s))
}

interface Props {
  bestellungen: Bestellung[]
  onAktion: (b: Bestellung, aktion: MenueAktion) => void
  onErfassen: () => void
}

/**
 * Die Auftraege als EINE Liste, nach Phase gruppiert (Variante C, Dez 2026).
 *
 * Vorher stand jede Phase als eigener Block mit grossen Karten, und jede
 * Karte trug alle ihre Knoepfe und Felder. Das war vollstaendig, aber man
 * fand nichts mehr. Jetzt eine Zeile je Auftrag; was man damit tun kann,
 * steht im Menue, und jedes Bearbeiten geht in einem eigenen Fenster auf.
 */
export function AuftraegeListe({ bestellungen, onAktion, onErfassen }: Props) {
  const { t } = useSprache()
  const [reiter, setReiter] = useState<Reiter>('laufend')
  const [suche, setSuche] = useState('')
  const [menue, setMenue] = useState<string | null>(null)

  useEffect(() => {
    if (!menue) return
    const zu = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return
      if (e instanceof MouseEvent && (e.target as HTMLElement).closest?.('.fmenue')) return
      setMenue(null)
    }
    document.addEventListener('mousedown', zu)
    document.addEventListener('keydown', zu)
    return () => {
      document.removeEventListener('mousedown', zu)
      document.removeEventListener('keydown', zu)
    }
  }, [menue])

  const gruppen = nachAbschnitt(bestellungen)
  const anzahlLaufend = LAUFEND.reduce((n, a) => n + gruppen.get(a)!.length, 0)
  const archiv = [...gruppen.get('archiv')!].sort((a, b) => (a.geaendert < b.geaendert ? 1 : -1))
  const abschnitte: Abschnitt[] = reiter === 'laufend' ? [...LAUFEND] : ['archiv']
  const zeilen = (a: Abschnitt) => (a === 'archiv' ? archiv : gruppen.get(a)!).filter((b) => passt(b, suche.trim()))
  const treffer = abschnitte.reduce((n, a) => n + zeilen(a).length, 0)

  const waehle = (b: Bestellung, aktion: MenueAktion) => {
    setMenue(null)
    onAktion(b, aktion)
  }

  const menuePunkte = (b: Bestellung, a: Abschnitt) => {
    /*
     * Die Schritte aus der alten Karte, ohne das, was jetzt anderswo steht:
     * Blaetter gehen unter die Dokumente, die Absage nach unten, und das
     * Paket gibt es nicht mehr.
     */
    const schritte = knoepfe(b, a, t, false).filter(
      (k) => (typeof k.tat === 'object' && !('paket' in k.tat)) || k.tat === 'boraBestellt',
    )
    const punkt = (text: string, aktion: MenueAktion, extra?: { haupt?: boolean; gesperrt?: string }) => (
      <button
        type="button"
        role="menuitem"
        key={text}
        className={extra?.haupt ? 'amenue__haupt' : undefined}
        disabled={Boolean(extra?.gesperrt)}
        onClick={() => waehle(b, aktion)}
      >
        {text}
        {extra?.gesperrt && <small>{extra.gesperrt}</small>}
      </button>
    )
    const fertig = abgeschlossen(b)
    return (
      <>
        {schritte.map((k) => punkt(k.text, { art: 'schritt', knopf: k }, { haupt: k.art === 'haupt', gesperrt: k.gesperrt }))}
        {schritte.length > 0 && <hr />}
        {punkt(t.aMenueKunde, { art: 'kunde' })}
        {punkt(t.aMenueNetze, { art: 'netze' })}
        {punkt(t.aMenueAblauf, { art: 'ablauf' })}
        {punkt(t.aMenueNotiz, { art: 'notiz' })}
        <hr />
        {b.positionen.length > 0 && punkt(t.offerteAnzeigen, { art: 'offerte' })}
        {['neu', 'klaerung', 'offerte', 'zusage'].includes(a) && b.positionen.length > 0 &&
          punkt(t.preisanfrageAnzeigen, { art: 'anfrageBlatt' })}
        {['bestellen', 'bora', 'ausliefern'].includes(a) && punkt(t.bestelltalonAnzeigen, { art: 'bestellBlatt' })}
        {fertig && punkt(t.quittungAnzeigen, { art: 'quittung' })}
        {fertig && punkt(t.aMenueBewertung, { art: 'bewertung' })}
        <hr />
        {a === 'archiv'
          ? punkt(t.datenLoeschen, { art: 'loeschen' })
          : punkt(t.knopfAbsagen, { art: 'absagen' })}
      </>
    )
  }

  const knopf = (b: Bestellung, a: Abschnitt) => (
    <div className="fmenue">
      <button type="button" className="fmenue__knopf" aria-haspopup="menu" aria-expanded={menue === b.id}
        aria-label={`${t.fAktionen}: ${b.kunde.name}`}
        onClick={() => setMenue(menue === b.id ? null : b.id)}>⋯</button>
      {menue === b.id && (
        <div className="fmenue__liste amenue" role="menu">
          {menuePunkte(b, a)}
        </div>
      )}
    </div>
  )

  const angaben = (b: Bestellung, a: Abschnitt) => {
    const tage = a === 'archiv' ? null : tageSeit(b.phaseSeit)
    const grenze = ZU_LANGE[a]
    const spaet = tage !== null && grenze !== undefined && tage >= grenze
    let schritt = naechsterSchritt(b, a, t)
    if (a === 'zusage' && spaet) schritt = t.aNaechstNachfassen
    const n = netzZahl([b])
    /* Ohne festgelegte Preise ist die Summe ein Richtpreis. */
    const ungefaehr = !b.preiseFestgelegtAm && b.art === 'anfrage' && a !== 'archiv'
    const zahl = formatChf(b.summeChf).replace(/^CHF\s*/, '')
    return { tage, spaet, schritt, n, betrag: `${ungefaehr ? '≈ ' : ''}${zahl}`, mitChf: `${ungefaehr ? '≈ ' : ''}CHF ${zahl}` }
  }

  return (
    <div className="fblock aliste">
      <div className="fblock__kopf">
        <div className="freiter" role="tablist">
          <button type="button" role="tab" aria-selected={reiter === 'laufend'} className={reiter === 'laufend' ? 'an' : undefined}
            onClick={() => setReiter('laufend')}>{t.aLaufend}<em>{anzahlLaufend}</em></button>
          <button type="button" role="tab" aria-selected={reiter === 'archiv'} className={reiter === 'archiv' ? 'an' : undefined}
            onClick={() => setReiter('archiv')}>{t.phaseArchiv}<em>{archiv.length}</em></button>
        </div>
        <div className="aliste__werkzeuge">
          <input className="input aliste__suche" type="search" placeholder={t.aSuchen} value={suche}
            onChange={(e) => setSuche(e.target.value)} aria-label={t.aSuchen} />
          <button type="button" className="btn" onClick={onErfassen}>{t.aErfassen}</button>
        </div>
      </div>

      {treffer === 0 && (suche || reiter === 'archiv') ? <p className="fleer">{t.aKeineTreffer}</p> : (
        <>
          <table className="ftabelle aliste__tabelle">
            <thead>
              <tr>
                <th>{t.aAuftrag}</th>
                <th className="fzahl">{t.fNetze}</th>
                <th className="fzahl">{t.aBetrag}</th>
                <th>{t.aNaechsterSchritt}</th>
                <th>{reiter === 'archiv' ? '' : t.aSeit}</th>
                <th />
              </tr>
            </thead>
            {abschnitte.map((a) => {
              const liste = zeilen(a)
              /* Leere Phasen bleiben als Zwischentitel stehen – aber nicht beim Suchen. */
              if (liste.length === 0 && (suche || a === 'archiv')) return null
              return (
                <tbody key={a}>
                  {a !== 'archiv' && (
                    <tr className={liste.length ? 'aliste__gruppe' : 'aliste__gruppe aliste__gruppe--leer'}>
                      <td colSpan={6}>{phasenTitel(a, t)}<em>{liste.length}</em></td>
                    </tr>
                  )}
                  {liste.map((b) => {
                    const z = angaben(b, a)
                    return (
                      <tr key={b.id} className="aliste__zeile">
                        <td>
                          <button type="button" className="aliste__name" onClick={() => onAktion(b, { art: 'netze' })}>
                            {b.kunde.name}
                          </button>
                          <span className="fklein fklein--inline"> · {b.referenz || b.id}</span>
                        </td>
                        <td className="fzahl">{z.n}</td>
                        <td className="fzahl">{z.betrag}</td>
                        <td className={z.spaet ? 'aliste__schritt aliste__schritt--spaet' : 'aliste__schritt'}>{z.schritt}</td>
                        <td className={z.spaet ? 'aliste__seit aliste__schritt--spaet' : 'aliste__seit'}>{seit(z.tage, t)}</td>
                        <td className="fzahl">{knopf(b, a)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              )
            })}
          </table>

          <ul className="fkarten aliste__karten">
            {abschnitte.map((a) => {
              const liste = zeilen(a)
              if (liste.length === 0 && (suche || a === 'archiv')) return null
              return [
                a !== 'archiv' && (
                  <li key={`g-${a}`} className={liste.length ? 'aliste__gruppe-karte' : 'aliste__gruppe-karte aliste__gruppe--leer'}>
                    {phasenTitel(a, t)}<em>{liste.length}</em>
                  </li>
                ),
                ...liste.map((b) => {
                  const z = angaben(b, a)
                  return (
                    <li key={b.id} className="fkarte">
                      <div className="fkarte__text">
                        <div>
                          <button type="button" className="aliste__name" onClick={() => onAktion(b, { art: 'netze' })}>
                            <strong>{b.kunde.name}</strong>
                          </button>{' '}
                          <span className="fklein fklein--inline">{b.referenz || b.id}</span>
                        </div>
                        <div className="fkarte__zeile">
                          {z.n} {z.n === 1 ? t.netz : t.netzeMehrzahl} · {z.mitChf}
                        </div>
                        <div className={z.spaet ? 'fkarte__zeile aliste__schritt--spaet' : 'fkarte__zeile'}>
                          {z.schritt}{z.tage !== null && ` · ${seit(z.tage, t)}`}
                        </div>
                      </div>
                      {knopf(b, a)}
                    </li>
                  )
                }),
              ]
            })}
          </ul>
        </>
      )}
    </div>
  )
}
