import { useEffect, useState } from 'react'
import type { Abrechnung, Bestellung } from '../../types'
import { formatChf } from '../../lib/format'
import { bezahltAm } from '../../lib/phasen'
import { zahlenFuer } from '../../lib/pl'
import {
  erledigtAbgerechnet, inEinerAbrechnung, lieferantZeilen, netzZahl, reiterFuer, type FinanzReiter,
} from '../../lib/finanzen'
import { useSprache, type AdminTexte } from '../admin/sprache'

/**
 * TOTAL KOSTEN wie in den Kennzahlen: Lieferant (bezahlt oder geschaetzt)
 * und Montage zum Ansatz (Deniz, Dezember 2026). Fuer die Abrechnung zaehlt
 * die Montage nicht als Kosten - dort ist sie Teil des Gewinns.
 *
 * Die Auftraege in drei Reitern, jeder mit einem Menue: Kosten begleichen,
 * Details bearbeiten.
 *
 * Breit eine Tabelle, schmal eine Karte je Auftrag - auf dem Handy passt
 * keine Tabelle mit sieben Spalten.
 */

interface Props {
  bestellungen: Bestellung[]
  abrechnungen: Abrechnung[]
  onKosten: (id: string) => void
  onDetails: (id: string) => void
}

function statusText(b: Bestellung, t: AdminTexte): { text: string; gut?: boolean } {
  switch (b.status) {
    case 'neu': return { text: t.phaseNeu }
    case 'klaerung': return { text: t.phaseKlaerung }
    case 'offerte': return { text: t.phaseOfferte }
    case 'zusage': return { text: t.phaseZusage }
    case 'bestellen': return { text: t.phaseBestellen }
    case 'bora': return { text: t.phaseBora }
    case 'abgesagt': return { text: t.phaseArchiv }
    case 'ausliefern': {
      if (!b.ausgeliefertAm) return { text: t.phaseAusliefern }
      return bezahltAm(b) ? { text: t.fAusgeliefertBezahlt, gut: true } : { text: t.fAusgeliefertOffen }
    }
  }
}

export function AuftragsListe({ bestellungen, abrechnungen, onKosten, onDetails }: Props) {
  const { t } = useSprache()
  const [reiter, setReiter] = useState<FinanzReiter>('laufend')
  const [menue, setMenue] = useState<string | null>(null)

  /* Ein offenes Menue schliesst bei jedem Klick daneben und mit Escape. */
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

  const erledigt = erledigtAbgerechnet(abrechnungen)
  const imEntwurf = inEinerAbrechnung(abrechnungen.filter((a) => !a.erledigtAm))
  const gruppen: Record<FinanzReiter, Bestellung[]> = { laufend: [], abgerechnet: [], vorZusage: [] }
  for (const b of bestellungen) {
    const r = reiterFuer(b, erledigt)
    if (r) gruppen[r].push(b)
  }
  /* Neueste oben. */
  for (const r of Object.keys(gruppen) as FinanzReiter[]) {
    gruppen[r].sort((a, b) => (a.eingang < b.eingang ? 1 : -1))
  }
  const REITER: { id: FinanzReiter; text: string }[] = [
    { id: 'laufend', text: t.fLaufend },
    { id: 'abgerechnet', text: t.fAbgerechnet },
    { id: 'vorZusage', text: t.fVorZusage },
  ]
  const liste = gruppen[reiter]
  const mitKosten = reiter !== 'vorZusage'

  const knopf = (b: Bestellung) => (
    <div className="fmenue">
      <button type="button" className="fmenue__knopf" aria-haspopup="menu" aria-expanded={menue === b.id}
        aria-label={`${t.fAktionen}: ${b.kunde.name}`}
        onClick={() => setMenue(menue === b.id ? null : b.id)}>⋯</button>
      {menue === b.id && (
        <div className="fmenue__liste" role="menu">
          {mitKosten && (
            <button type="button" role="menuitem" onClick={() => { setMenue(null); onKosten(b.id) }}>
              {t.fKostenBegleichen}
            </button>
          )}
          <button type="button" role="menuitem" onClick={() => { setMenue(null); onDetails(b.id) }}>
            {t.fDetailsBearbeiten}
          </button>
        </div>
      )}
    </div>
  )

  const status = (b: Bestellung) => {
    const s = statusText(b, t)
    return (
      <>
        <span className={`fchip${s.gut ? ' fchip--gut' : ''}`}>{s.text}</span>
        {imEntwurf.has(b.id) && <span className="fchip fchip--hinweis">{t.fImEntwurf}</span>}
      </>
    )
  }

  /* Ein Wort genuegt: Was genau bezahlt ist, zeigt der Dialog "Kosten begleichen". */
  const kosten = (b: Bestellung) => {
    const z = lieferantZeilen(b)
    const n = z.filter((x) => x.posten).length
    const [text, art] = n === z.length ? [t.fKostenAlle, ' fchip--gut']
      : n === 0 ? [t.fKostenKeine, ''] : [t.fKostenTeil, ' fchip--hinweis']
    return <span className={`fchip${art}`}>{text}</span>
  }

  return (
    <div className="fblock">
      <div className="fblock__kopf">
        <h2>{t.fAuftraege}</h2>
        <div className="freiter" role="tablist">
          {REITER.map((r) => (
            <button key={r.id} type="button" role="tab" aria-selected={reiter === r.id}
              className={reiter === r.id ? 'an' : undefined} onClick={() => setReiter(r.id)}>
              {r.text}<em>{gruppen[r.id].length}</em>
            </button>
          ))}
        </div>
      </div>

      {liste.length === 0 ? <p className="fleer">{t.fKeine}</p> : (
        <>
          <table className="ftabelle fauftraege__tabelle">
            <thead>
              <tr>
                <th>{t.zAuftrag}</th>
                <th className="fzahl">{t.fNetze}</th>
                <th className="fzahl">{t.zErloes}</th>
                <th className="fzahl">{t.fTotalKosten}</th>
                <th>{t.fStatus}</th>
                {mitKosten && <th>{t.fKostenBezahlt}</th>}
                <th aria-label={t.fAktionen} />
              </tr>
            </thead>
            <tbody>
              {liste.map((b) => (
                <tr key={b.id}>
                  <td>{b.kunde.name}<span className="fklein">{b.referenz}</span></td>
                  <td className="fzahl">{netzZahl(b)}</td>
                  <td className="fzahl">{formatChf(zahlenFuer(b).erloesChf)}</td>
                  <td className="fzahl">{formatChf(zahlenFuer(b).kostenChf)}</td>
                  <td>{status(b)}</td>
                  {mitKosten && <td>{kosten(b)}</td>}
                  <td className="fzahl">{knopf(b)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="fkarten">
            {liste.map((b) => (
              <li key={b.id} className="fkarte">
                <div className="fkarte__text">
                  <div><strong>{b.kunde.name}</strong> <span className="fklein fklein--inline">{b.referenz}</span></div>
                  <div className="fkarte__zeile">
                    {netzZahl(b)} {t.fNetze} · {formatChf(zahlenFuer(b).erloesChf)} · {t.zKosten} {formatChf(zahlenFuer(b).kostenChf)}
                  </div>
                  <div className="fkarte__zeile">
                    {status(b)}
                    {mitKosten && <>{t.fLieferant} {kosten(b)}</>}
                  </div>
                </div>
                {knopf(b)}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
