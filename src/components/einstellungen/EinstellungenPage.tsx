import { useEffect, useState } from 'react'
import { STAND_2026, VORSCHLAG_SAETZE } from '../../data/kostenConfig'
import { adminStatus } from '../../lib/adminApi'
import { kostensaetzeLaden, kostensaetzeSpeichern, useKostensaetze } from '../../lib/einstellungen'
import { richtpreisAusKosten, selbstkostenMit } from '../../lib/estimate'
import { betragAusText, formatChf } from '../../lib/format'
import { eigeneFassungVorhanden, SATZ_SCHLUESSEL, saetze } from '../../lib/kostensaetze'
import type { Kostensaetze, SatzSchluessel } from '../../types'
import { AdminBereiche, type AdminBereich } from '../admin/AdminBereiche'
import { datum } from '../admin/hilfen'
import { SprachRahmen } from '../admin/SprachRahmen'
import { SprachSchalter } from '../admin/SprachSchalter'
import { useSprache } from '../admin/sprache'
import './EinstellungenPage.css'

/**
 * Der Bereich "Einstellungen": die Erfahrungswerte fuer die Kosten.
 *
 * WARUM ES DIESE SEITE GIBT. Die Saetze standen im Code; jeder neue Preis
 * vom Lieferanten brauchte ein Release. Jetzt pflegen Deniz und Ufuk sie
 * selbst. Rechnen tut die Seite nicht anders als der Rest - sie zeigt mit
 * denselben Funktionen (src/lib/estimate.ts), was ein Beispielnetz mit den
 * eingetippten Werten kosten und kosten duerfte, BEVOR gespeichert wird.
 */

interface Props {
  onWechsel: (bereich: AdminBereich) => void
}

export function EinstellungenPage(props: Props) {
  return (
    <SprachRahmen>
      <EinstellungenMaske {...props} />
    </SprachRahmen>
  )
}

type Felder = Record<SatzSchluessel | 'eurChf' | 'versandProNetzEur' | 'steuerProNetzChf' | 'dritteProNetzEur', string>

function felderAus(f: Omit<Kostensaetze, 'gueltigAb'>): Felder {
  return {
    ...(Object.fromEntries(SATZ_SCHLUESSEL.map((s) => [s, String(f.proM2Eur[s])])) as Record<SatzSchluessel, string>),
    eurChf: String(f.eurChf),
    versandProNetzEur: String(f.versandProNetzEur),
    steuerProNetzChf: String(f.steuerProNetzChf),
    dritteProNetzEur: String(f.dritteProNetzEur),
  }
}

/** Aus den Feldern eine Fassung - oder null, solange etwas nicht taugt. */
function fassungAus(felder: Felder): Omit<Kostensaetze, 'gueltigAb'> | null {
  const zahl = (s: string) => {
    const n = betragAusText(s)
    return n !== null && n >= 0 ? n : null
  }
  const proM2Eur = {} as Record<SatzSchluessel, number>
  for (const s of SATZ_SCHLUESSEL) {
    const n = zahl(felder[s])
    if (!n) return null
    proM2Eur[s] = n
  }
  const eurChf = zahl(felder.eurChf)
  const versandProNetzEur = zahl(felder.versandProNetzEur)
  const steuerProNetzChf = zahl(felder.steuerProNetzChf)
  const dritteProNetzEur = felder.dritteProNetzEur.trim() === '' ? 0 : zahl(felder.dritteProNetzEur)
  if (!eurChf || versandProNetzEur === null || steuerProNetzChf === null || dritteProNetzEur === null) return null
  return { proM2Eur, eurChf, versandProNetzEur, steuerProNetzChf, dritteProNetzEur }
}

function EinstellungenMaske({ onWechsel }: Props) {
  const { t, ort } = useSprache()
  const fassungen = useKostensaetze()
  const [angemeldet, setAngemeldet] = useState<boolean | null>(null)
  const [felder, setFelder] = useState<Felder>(() => felderAus(eigeneFassungVorhanden() ? saetze() : VORSCHLAG_SAETZE))
  const [geaendert, setGeaendert] = useState(false)
  const [laeuft, setLaeuft] = useState(false)
  const [meldung, setMeldung] = useState<{ gut: boolean; text: string } | null>(null)

  useEffect(() => {
    let aktiv = true
    adminStatus()
      .then(async (s) => {
        if (!aktiv) return
        setAngemeldet(s.angemeldet)
        if (s.angemeldet) await kostensaetzeLaden(true)
      })
      .catch(() => aktiv && setAngemeldet(false))
    return () => { aktiv = false }
  }, [])

  /* Kommen die gespeicherten Werte erst nach dem ersten Zeichnen, sollen sie in den Feldern stehen – solange niemand tippt. */
  useEffect(() => {
    if (!geaendert && eigeneFassungVorhanden()) setFelder(felderAus(saetze()))
  }, [fassungen, geaendert])

  const entwurf = fassungAus(felder)
  const kurs = entwurf?.eurChf ?? (betragAusText(felder.eurChf) || 0)
  const inChf = (feld: keyof Felder) => {
    const n = betragAusText(felder[feld])
    return n !== null && kurs > 0 ? formatChf(Math.round(n * kurs * 100) / 100) : '–'
  }

  const setze = (feld: keyof Felder) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setFelder((f) => ({ ...f, [feld]: e.target.value }))
    setGeaendert(true)
    setMeldung(null)
  }

  const speichern = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!entwurf) { setMeldung({ gut: false, text: t.einstUngueltig }); return }
    setLaeuft(true)
    try {
      await kostensaetzeSpeichern(entwurf)
      setGeaendert(false)
      setMeldung({ gut: true, text: t.einstGespeichert })
    } catch (f) {
      setMeldung({ gut: false, text: f instanceof Error ? f.message : String(f) })
    }
    setLaeuft(false)
  }

  /* Das Beispiel rechnet mit den Feldern, nicht mit dem Gespeicherten: Man sieht die Folge, bevor man speichert. */
  const beispielKosten = entwurf ? selbstkostenMit({ ...entwurf, gueltigAb: '' }, 100, 150, 'normal', '2.8') : null
  const gespeichert = fassungen.filter((f) => f !== STAND_2026).slice().reverse()

  const eurFeld = (feld: keyof Felder, beschriftung: string, id: string) => (
    <div className="einst__feld">
      <label htmlFor={id} className="field__label">{beschriftung}</label>
      <div className="einst__eingabe">
        <input id={id} className="input" inputMode="decimal" value={felder[feld]} onChange={setze(feld)} />
        <span className="einst__einheit">EUR</span>
      </div>
      <span className="field__hint">≈ {inChf(feld)}</span>
    </div>
  )

  return (
    <section className="section admin einst">
      <div className="shell">
        <AdminBereiche aktiv="einstellungen" onWechsel={onWechsel} />
        <div className="admin__kopf">
          <h1>{t.einstTitel}</h1>
          <div className="admin__werkzeuge"><SprachSchalter /></div>
        </div>

        {angemeldet === false && <p className="admin__hinweis">{t.einstAnmelden}</p>}

        {angemeldet && (
          <form className="einst__form" onSubmit={speichern}>
            <p className="einst__einleitung">{t.einstEinleitung}</p>
            {!eigeneFassungVorhanden() && <p className="einst__hinweis">{t.einstNochNie}</p>}

            <fieldset className="einst__block">
              <legend>{t.einstKostenM2}</legend>
              <div className="einst__reihe einst__reihe--zwei">
                {(['1.8', '2.8'] as const).flatMap((rahmen) => [
                  <div key={`${rahmen}-n`}>{eurFeld(`${rahmen}|normal`, `${t.einstRahmen} ${rahmen} cm · ${t.einstGewebeNormal}`, `satz-${rahmen}-normal`)}</div>,
                  <div key={`${rahmen}-e`}>{eurFeld(`${rahmen}|engmaschig`, `${t.einstRahmen} ${rahmen} cm · ${t.einstGewebeEng}`, `satz-${rahmen}-eng`)}</div>,
                ])}
              </div>
              <div className="einst__feld einst__kurs">
                <label htmlFor="kurs" className="field__label">{t.einstKurs}</label>
                <div className="einst__eingabe">
                  <input id="kurs" className="input" inputMode="decimal" value={felder.eurChf} onChange={setze('eurChf')} />
                  <span className="einst__einheit">CHF</span>
                </div>
              </div>
            </fieldset>

            <fieldset className="einst__block">
              <legend>{t.einstJeNetz}</legend>
              <div className="einst__reihe">
                {eurFeld('versandProNetzEur', t.einstVersand, 'versand')}
                <div className="einst__feld">
                  <label htmlFor="steuer" className="field__label">{t.einstSteuer}</label>
                  <div className="einst__eingabe">
                    <input id="steuer" className="input" inputMode="decimal" value={felder.steuerProNetzChf} onChange={setze('steuerProNetzChf')} />
                    <span className="einst__einheit">CHF</span>
                  </div>
                </div>
                {eurFeld('dritteProNetzEur', t.einstDritte, 'dritte')}
              </div>
              <p className="field__hint">{t.einstDritteHinweis}</p>
            </fieldset>

            <div className="einst__beispiel" aria-live="polite">
              <strong>{t.einstBeispiel}</strong>
              <span>{t.einstSelbstkosten}: {beispielKosten !== null ? formatChf(beispielKosten) : '–'}</span>
              <span>{t.einstRichtpreis}: {beispielKosten !== null ? formatChf(richtpreisAusKosten(beispielKosten)) : '–'}</span>
            </div>

            {meldung && (
              <p className={`form-status ${meldung.gut ? 'form-status--note' : 'form-status--error'}`} role="status">
                {meldung.text}
              </p>
            )}
            <button type="submit" className="btn" disabled={laeuft}>
              {laeuft ? t.wirdGespeichert : t.einstSpeichern}
            </button>
          </form>
        )}

        {angemeldet && (
          <details className="einst__verlauf">
            <summary>{t.einstVerlauf}</summary>
            <ul>
              {gespeichert.map((f) => (
                <li key={f.gueltigAb}>
                  {t.einstGiltSeit} {datum(f.gueltigAb, ort)}: {SATZ_SCHLUESSEL.map((s) => f.proM2Eur[s]).join(' / ')} EUR/m²,
                  {' '}1 EUR = {f.eurChf} CHF, {t.einstVersand} {f.versandProNetzEur} EUR, {t.einstSteuer} {f.steuerProNetzChf} CHF,
                  {' '}{t.einstDritte} {f.dritteProNetzEur} EUR
                </li>
              ))}
              <li>{t.einstStand2026}: {STAND_2026.proM2Eur['2.8|normal']} / {STAND_2026.proM2Eur['2.8|engmaschig']} EUR/m², 1 EUR = {STAND_2026.eurChf} CHF, {t.einstVersand} {STAND_2026.alt?.versandProNetzChf} CHF, {t.einstSteuer} {((STAND_2026.alt?.steuerAnteilWare ?? 0) * 100).toFixed(1)} %</li>
            </ul>
          </details>
        )}
      </div>
    </section>
  )
}
