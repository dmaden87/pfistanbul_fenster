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

  /* Eine Zeile je Wert: Bezeichnung links, Feld, Einheit und Franken rechts - wie in Deniz' Skizze. */
  const zeile = (feld: keyof Felder, beschriftung: string, einheit: 'EUR' | 'CHF', mitChf: boolean) => (
    <div className="einst__zeile" key={feld}>
      <label htmlFor={`einst-${feld}`}>{beschriftung}</label>
      <input id={`einst-${feld}`} className="input" inputMode="decimal" value={felder[feld]} onChange={setze(feld)} />
      <span className="einst__einheit">
        <strong>{einheit}</strong>
        {mitChf && <> ≈ {inChf(feld)}</>}
      </span>
    </div>
  )

  return (
    <section className="section admin einst">
      <div className="shell">
        <AdminBereiche
          aktiv="einstellungen"
          onWechsel={onWechsel}
          onAktualisieren={angemeldet ? () => void kostensaetzeLaden(true) : undefined}
        />
        <h1 className="visually-hidden">{t.einstTitel}</h1>

        {angemeldet === false && <p className="admin__hinweis">{t.einstAnmelden}</p>}

        {angemeldet && (
          <form className="einst__form" onSubmit={speichern}>
            <fieldset className="einst__gruppe">
              <legend>{t.einstKostenM2}</legend>
              {(['1.8', '2.8'] as const).flatMap((rahmen) => [
                zeile(`${rahmen}|normal`, `${t.einstRahmen} ${rahmen} cm · ${t.einstGewebeNormal}`, 'EUR', true),
                zeile(`${rahmen}|engmaschig`, `${t.einstRahmen} ${rahmen} cm · ${t.einstGewebeEng}`, 'EUR', true),
              ])}
              <div className="einst__trenner" />
              {zeile('eurChf', t.einstKurs, 'CHF', false)}
            </fieldset>

            <fieldset className="einst__gruppe">
              <legend>{t.einstJeNetz}</legend>
              {zeile('versandProNetzEur', t.einstVersand, 'EUR', true)}
              {zeile('steuerProNetzChf', t.einstSteuer, 'CHF', false)}
              {zeile('dritteProNetzEur', t.einstDritte, 'EUR', true)}
              <p className="einst__klein">{t.einstDritteHinweis}</p>
            </fieldset>

            <div className="einst__fuss">
              <div className="einst__beispiel" aria-live="polite">
                <strong>{t.einstBeispiel}</strong>
                <span>{t.einstSelbstkosten}: {beispielKosten !== null ? formatChf(beispielKosten) : '–'}</span>
                <span>{t.einstRichtpreis}: {beispielKosten !== null ? formatChf(richtpreisAusKosten(beispielKosten)) : '–'}</span>
              </div>
              <button type="submit" className="btn" disabled={laeuft}>
                {laeuft ? t.wirdGespeichert : t.einstSpeichern}
              </button>
            </div>

            {meldung && (
              <p className={`form-status ${meldung.gut ? 'form-status--note' : 'form-status--error'}`} role="status">
                {meldung.text}
              </p>
            )}
            <p className="einst__klein">
              {!eigeneFassungVorhanden() && <>{t.einstNochNie} </>}
              {t.einstEinleitung}
            </p>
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
