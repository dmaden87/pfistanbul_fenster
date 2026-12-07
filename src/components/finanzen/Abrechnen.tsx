import { useState } from 'react'
import type { Abrechnung, Auslage, Beteiligter, Bestellung } from '../../types'
import { beteiligte } from '../../data/kostenConfig'
import { formatChf } from '../../lib/format'
import {
  abrechenbare, offeneAuslagen, zweierEntwurf, zweierZahlen, ZWEI,
} from '../../lib/finanzen'
import { fuelle, useSprache } from '../admin/sprache'
import { AbrechnungBlatt } from '../zahlen/AbrechnungBlatt'
import { ZweierBlatt, ZweierSumme } from './ZweierBlatt'

/**
 * Abrechnen: Auftraege und Betriebsausgaben ankreuzen, Entwurf pruefen,
 * abschliessen.
 *
 * VORAUSGEWAEHLT IST, WAS FERTIG IST: ausgeliefert, bezahlt, Kosten
 * beglichen - dazu alle offenen Betriebsausgaben. Ein Auftrag, der noch
 * nicht ausgeliefert oder bezahlt ist, laesst sich trotzdem ankreuzen; dann
 * fragt die Zeile nach, ob er damit als ausgeliefert, montiert und bezahlt
 * gilt (Deniz, Dezember 2026). Ohne beglichene Kosten geht es nicht: Sonst
 * wuesste niemand, wem was zurueckgeht.
 */

export interface Erstellen {
  auftraege: Bestellung[]
  auslagen: Auslage[]
  einkassiertVon: Beteiligter
}

interface Props {
  bestellungen: Bestellung[]
  auslagen: Auslage[]
  abrechnungen: Abrechnung[]
  sendet: boolean
  onKosten: (id: string) => void
  onErstellen: (e: Erstellen) => Promise<void>
  onAbschliessen: (a: Abrechnung) => Promise<void>
  onVerwerfen: (a: Abrechnung) => Promise<void>
  onNotiz: (a: Abrechnung, notiz: string) => Promise<void>
}

export function Abrechnen({
  bestellungen, auslagen, abrechnungen, sendet, onKosten, onErstellen, onAbschliessen, onVerwerfen, onNotiz,
}: Props) {
  const { t } = useSprache()
  const [kasse, setKasse] = useState<Beteiligter>('deniz')
  /* Abweichungen von der Vorauswahl - so bleibt neu Dazugekommenes richtig vorgewaehlt. */
  const [an, setAn] = useState<string[]>([])
  const [aus, setAus] = useState<string[]>([])
  const [frage, setFrage] = useState<string | null>(null)
  const [ohneAusgaben, setOhneAusgaben] = useState<string[]>([])
  const [zeigeFruehere, setZeigeFruehere] = useState(false)
  const [offen, setOffen] = useState<string | null>(null)
  const [notiz, setNotiz] = useState<string | null>(null)

  const entwurf = abrechnungen.find((a) => !a.erledigtAm)
  const fruehere = abrechnungen.filter((a) => a.erledigtAm)
  const kandidaten = abrechenbare(bestellungen, abrechnungen)
  const ausgaben = offeneAuslagen(auslagen, abrechnungen)

  const fertig = (k: (typeof kandidaten)[number]) => k.kostenBeglichen && !k.nichtAusgeliefert && !k.nichtBezahlt
  const gewaehlt = (k: (typeof kandidaten)[number]) =>
    k.kostenBeglichen && !aus.includes(k.bestellung.id) && (fertig(k) || an.includes(k.bestellung.id))

  const umschalten = (k: (typeof kandidaten)[number], wert: boolean) => {
    const id = k.bestellung.id
    if (!wert) {
      setAn((l) => l.filter((x) => x !== id))
      setAus((l) => [...l.filter((x) => x !== id), id])
      return
    }
    setAus((l) => l.filter((x) => x !== id))
    if (fertig(k)) return
    setFrage(id)
  }

  const auftraege = kandidaten.filter(gewaehlt).map((k) => k.bestellung)
  const gewaehlteAusgaben = ausgaben.filter((a) => !ohneAusgaben.includes(a.id))
  const vorschau = (() => {
    const e = zweierEntwurf(auftraege, gewaehlteAusgaben, kasse)
    return zweierZahlen(e.auftraege, e.posten, kasse)
  })()

  const fruehereListe = (
    <>
      {fruehere.length > 0 && (
        <button type="button" className="btn btn--quiet btn--sm" onClick={() => setZeigeFruehere((v) => !v)}>
          {zeigeFruehere ? t.fFruehereZu : fuelle(t.fFruehere, { n: fruehere.length })}
        </button>
      )}
    </>
  )

  return (
    <div className="fblock">
      <div className="fblock__kopf">
        <h2>{t.fAbrechnen}</h2>
        {fruehereListe}
      </div>

      {zeigeFruehere && (
        <ul className="fhistorie">
          {fruehere.map((a) => (
            <li key={a.id}>
              <button type="button" className="fhistorie__kopf" aria-expanded={offen === a.id}
                onClick={() => setOffen(offen === a.id ? null : a.id)}>
                <strong>{a.nummer}</strong>
                <span className="fklein fklein--inline">
                  {(a.erledigtAm ?? a.erstelltAm).slice(0, 10)} · {a.auftraege.length} {t.fAbAuftraege}
                  {a.modell !== 'zweier' && ` · ${t.fMitBora}`}
                </span>
                <span className="fzahl">{formatChf(a.erloesChf)}</span>
              </button>
              {offen === a.id && (
                <div className="fhistorie__inhalt">
                  {a.notiz && <p className="fklein">{a.notiz}</p>}
                  {a.modell === 'zweier' ? <ZweierBlatt abrechnung={a} /> : <AbrechnungBlatt abrechnung={a} t={t} />}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {entwurf ? (
        <div className="fentwurf">
          <p className="fklein">
            <span className="fchip fchip--hinweis">{t.zEntwurf}</span> {entwurf.nummer} · {t.fEntwurfSatz}
          </p>
          {entwurf.modell === 'zweier'
            ? <ZweierBlatt abrechnung={entwurf} />
            : <AbrechnungBlatt abrechnung={entwurf} t={t} />}
          <div className="field fentwurf__notiz">
            <label className="field__label" htmlFor="fentwurf-notiz">{t.fNotiz}</label>
            <input id="fentwurf-notiz" className="input" maxLength={300}
              value={notiz ?? entwurf.notiz ?? ''}
              onChange={(e) => setNotiz(e.target.value)}
              onBlur={() => { if (notiz !== null && notiz !== (entwurf.notiz ?? '')) void onNotiz(entwurf, notiz) }} />
          </div>
          <div className="fknoepfe">
            <button type="button" className="btn" disabled={sendet} onClick={() => void onAbschliessen(entwurf)}>
              {t.fAbschliessen}
            </button>
            <button type="button" className="btn btn--ghost" disabled={sendet} onClick={() => {
              if (entwurf.einkassiertVon) setKasse(entwurf.einkassiertVon)
              void onVerwerfen(entwurf)
            }}>
              {t.fAendern}
            </button>
          </div>
        </div>
      ) : (
        <div className="fabrechnen">
          <div className="fabrechnen__auswahl">
            <h3>{t.fAbAuftraege}</h3>
            {kandidaten.length === 0 && <p className="fleer">{t.fKeine}</p>}
            <ul className="fwahlliste">
              {kandidaten.map((k) => {
                const b = k.bestellung
                const id = `fab-${b.id}`
                return (
                  <li key={b.id}>
                    <div className="fwahlliste__zeile">
                      <input id={id} type="checkbox" checked={gewaehlt(k)} disabled={!k.kostenBeglichen}
                        onChange={(e) => umschalten(k, e.target.checked)} />
                      <label htmlFor={id}>
                        {b.kunde.name} <span className="fklein fklein--inline">{b.referenz}</span>
                      </label>
                      <span className="fzahl">{formatChf(k.erloesChf)}</span>
                    </div>
                    <div className="fwahlliste__hinweise">
                      {!k.kostenBeglichen && (
                        <button type="button" className="fchip fchip--warnung fchip--knopf" onClick={() => onKosten(b.id)}>
                          {t.fKostenOffen} → {t.fKostenBegleichen}
                        </button>
                      )}
                      {k.nichtAusgeliefert && <span className="fchip fchip--warnung">{t.fNichtGeliefert}</span>}
                      {k.nichtBezahlt && <span className="fchip fchip--warnung">{t.fNichtBezahltKunde}</span>}
                    </div>
                    {frage === b.id && (
                      <div className="ffrage">
                        <p>{t.fGiltAls}</p>
                        <button type="button" className="btn btn--sm" onClick={() => {
                          setAn((l) => [...l.filter((x) => x !== b.id), b.id])
                          setFrage(null)
                        }}>{t.fJaSo}</button>
                        <button type="button" className="btn btn--quiet btn--sm" onClick={() => setFrage(null)}>
                          {t.fNein}
                        </button>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>

            <h3>{t.fAbAusgaben}</h3>
            {ausgaben.length === 0 && <p className="fleer">{t.fKeine}</p>}
            <ul className="fwahlliste">
              {ausgaben.map((a) => {
                const id = `fab-a-${a.id}`
                return (
                  <li key={a.id}>
                    <div className="fwahlliste__zeile">
                      <input id={id} type="checkbox" checked={!ohneAusgaben.includes(a.id)}
                        onChange={(e) => setOhneAusgaben((l) => e.target.checked
                          ? l.filter((x) => x !== a.id) : [...l, a.id])} />
                      <label htmlFor={id}>
                        {a.bezeichnung} <span className="fklein fklein--inline">· {beteiligte[a.traeger]}</span>
                      </label>
                      <span className="fzahl">{formatChf(a.betragChf)}</span>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>

          <div>
            <div className="fkasse" role="group" aria-label={t.fEinkassiert}>
              <span>{t.fEinkassiert}</span>
              {ZWEI.map((wer) => (
                <button key={wer} type="button" className={`fwahl${kasse === wer ? ' fwahl--an' : ''}`}
                  aria-pressed={kasse === wer} onClick={() => setKasse(wer)}>
                  {beteiligte[wer]}
                </button>
              ))}
            </div>
            <ZweierSumme zahlen={vorschau} einkassiertVon={kasse} />
            <div className="fknoepfe">
              <button type="button" className="btn"
                disabled={sendet || auftraege.length + gewaehlteAusgaben.length === 0}
                onClick={() => void onErstellen({ auftraege, auslagen: gewaehlteAusgaben, einkassiertVon: kasse })}>
                {t.fAbrechnungErstellen}
              </button>
              {auftraege.length + gewaehlteAusgaben.length === 0 && <span className="fklein">{t.fNichtsGewaehlt}</span>}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
