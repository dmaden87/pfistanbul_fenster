import { useState } from 'react'
import type { Beteiligter, Bestellung, KostenPosten } from '../../types'
import { beteiligte } from '../../data/kostenConfig'
import { betragAusText, formatChf } from '../../lib/format'
import { inChf } from '../../lib/kostensaetze'
import {
  kostenNachBegleichen, lieferantZeilen, LIEFERANT_POSTEN, netzZahl, ZWEI,
  type LieferantArt, type LieferantEingabe,
} from '../../lib/finanzen'
import { fuelle, useSprache } from '../admin/sprache'
import { Dialog } from './Dialog'

/**
 * "Kosten begleichen": Netze, Versand und Einfuhr eines Auftrags als beim
 * Lieferanten bezahlt vermerken - und wer von uns bezahlt hat.
 *
 * VORBELEGT MIT DER SCHAETZUNG aus den Einstellungen, in Euro wie beim
 * Lieferanten. Die Einfuhr kommt in Franken (Bescheid vom Zoll), also wird
 * sie in Franken getippt. Bezahlt ist eine Zeile, sobald eine Person
 * gewaehlt ist; nochmals tippen nimmt sie wieder weg.
 */

interface Zeile {
  betrag: string
  traeger: Beteiligter | null
  am: string
  /** Schon in einer abgeschlossenen Abrechnung: nicht mehr veraenderbar. */
  fest: boolean
}

const heute = () => new Date().toISOString().slice(0, 10)

function zahlText(n: number): string {
  return n.toFixed(2)
}

interface Props {
  bestellung: Bestellung
  onSpeichern: (kosten: KostenPosten[]) => Promise<void>
  onSchliessen: () => void
}

export function KostenDialog({ bestellung: b, onSpeichern, onSchliessen }: Props) {
  const { t } = useSprache()
  const zeilenInfo = lieferantZeilen(b)
  const TITEL: Record<LieferantArt, string> = { netze: t.fNetze, versand: t.fVersand, einfuhr: t.fEinfuhr }

  const [zeilen, setZeilen] = useState<Record<LieferantArt, Zeile>>(() => {
    const raus = {} as Record<LieferantArt, Zeile>
    for (const z of zeilenInfo) {
      const inEur = LIEFERANT_POSTEN[z.art].inEur
      const p = z.posten
      const betrag = p
        ? (inEur ? (p.betragEur ?? p.betragChf) : p.betragChf)
        : (inEur ? (z.schaetzungEur ?? 0) : z.schaetzungChf)
      raus[z.art] = {
        betrag: zahlText(betrag),
        traeger: p && p.traeger !== 'bora' ? p.traeger : null,
        am: p?.am?.slice(0, 10) ?? '',
        fest: p?.bezahlt === true,
      }
    }
    return raus
  })
  const [kommentar, setKommentar] = useState(
    zeilenInfo.map((z) => z.posten?.kommentar).find((k) => k) ?? '',
  )
  const [sendet, setSendet] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)

  const setze = (art: LieferantArt, teil: Partial<Zeile>) =>
    setZeilen((z) => ({ ...z, [art]: { ...z[art], ...teil } }))

  const waehle = (art: LieferantArt, wer: Beteiligter) => {
    const z = zeilen[art]
    if (z.traeger === wer) setze(art, { traeger: null })
    else setze(art, { traeger: wer, am: z.am || heute() })
  }

  const ungueltig = (Object.keys(zeilen) as LieferantArt[]).some((art) => {
    const z = zeilen[art]
    if (!z.traeger || z.fest) return false
    const n = betragAusText(z.betrag)
    return n === null || n < 0
  })

  const speichern = async () => {
    setSendet(true)
    setFehler(null)
    const eingaben: Partial<Record<LieferantArt, LieferantEingabe>> = {}
    for (const art of Object.keys(zeilen) as LieferantArt[]) {
      const z = zeilen[art]
      if (z.fest) continue
      eingaben[art] = {
        betrag: z.traeger ? betragAusText(z.betrag) : null,
        traeger: z.traeger ?? 'deniz',
        am: z.am || heute(),
        kommentar,
      }
    }
    try {
      await onSpeichern(kostenNachBegleichen(b, eingaben))
      onSchliessen()
    } catch (f) {
      setFehler(f instanceof Error ? f.message : String(f))
      setSendet(false)
    }
  }

  const n = netzZahl(b)
  return (
    <Dialog
      titel={t.fKostenBegleichen}
      untertitel={`${b.kunde.name} · ${b.referenz} · ${n} ${t.fNetze}`}
      onSchliessen={onSchliessen}
    >
      <p className="fdialog__hinweis">{t.fBegleichenSatz}</p>
      {zeilenInfo.map((info) => {
        const z = zeilen[info.art]
        const inEur = LIEFERANT_POSTEN[info.art].inEur
        const zahl = betragAusText(z.betrag)
        const schaetzung = inEur
          ? `EUR ${zahlText(info.schaetzungEur ?? 0)} ≈ ${formatChf(info.schaetzungChf)}`
          : formatChf(info.schaetzungChf)
        return (
          <div key={info.art} className={`fkosten${z.traeger ? ' fkosten--bezahlt' : ''}`}>
            <div className="fkosten__titel">
              <strong>{TITEL[info.art]}</strong>
              <small>{z.fest ? t.fSchonZurueck : fuelle(t.fGeschaetzt, { betrag: schaetzung })}</small>
            </div>
            <div className="fkosten__betrag">
              <span className="fkosten__waehrung">{inEur ? 'EUR' : 'CHF'}</span>
              <input
                className="input"
                inputMode="decimal"
                value={z.betrag}
                disabled={z.fest}
                aria-label={TITEL[info.art]}
                onChange={(e) => setze(info.art, { betrag: e.target.value })}
              />
              {inEur && <small className="fkosten__chf">≈ {zahl === null ? '–' : formatChf(inChf(zahl))}</small>}
            </div>
            <div className="fkosten__wer" role="group" aria-label={t.fBezahltVon}>
              <span>{t.fBezahltVon}</span>
              {ZWEI.map((wer) => (
                <button
                  key={wer}
                  type="button"
                  disabled={z.fest}
                  className={`fwahl${z.traeger === wer ? ' fwahl--an' : ''}`}
                  aria-pressed={z.traeger === wer}
                  onClick={() => waehle(info.art, wer)}
                >
                  {beteiligte[wer]}
                </button>
              ))}
              {z.traeger ? (
                <input
                  className="input fkosten__datum"
                  type="date"
                  value={z.am}
                  disabled={z.fest}
                  aria-label={t.zDatum}
                  onChange={(e) => setze(info.art, { am: e.target.value })}
                />
              ) : (
                <small className="fkosten__offen">{t.fNichtBezahlt}</small>
              )}
            </div>
          </div>
        )
      })}
      <div className="field fkosten__kommentar">
        <label className="field__label" htmlFor="fkosten-kommentar">{t.fKommentar}</label>
        <input id="fkosten-kommentar" className="input" maxLength={120} value={kommentar}
          onChange={(e) => setKommentar(e.target.value)} />
      </div>
      {fehler && <p className="form-status form-status--error">{fehler}</p>}
      <div className="fdialog__fuss">
        <button type="button" className="btn btn--quiet" onClick={onSchliessen}>{t.abbrechen}</button>
        <button type="button" className="btn" disabled={sendet || ungueltig} onClick={() => void speichern()}>
          {t.speichern}
        </button>
      </div>
    </Dialog>
  )
}
