import { useState } from 'react'
import type { Bestellung, BestellAenderung, BestellPosition } from '../../types'
import { formatChf } from '../../lib/format'
import { ABSAGE_GRUENDE } from '../../lib/aktionen'
import { bezahltAm, preisAenderbar, abschnittFuer, PREISPHASEN } from '../../lib/phasen'
import { operator } from '../../data/operator'
import {
  datum,
  grundText,
  montageBetrag,
  positionDetail,
  positionenSumme,
  tag,
  whatsappNummer,
  zahlungsdifferenz,
  zahlungstext,
} from '../admin/hilfen'
import { NetzEditor } from '../admin/NetzEditor'
import { Angebot } from '../admin/Angebot'
import { KontaktEditor } from '../admin/KontaktEditor'
import { fuelle, useSprache } from '../admin/sprache'

/*
 * Die Fenster hinter dem Menue einer Auftragszeile. Jedes zeigt nur seine
 * eigenen Felder - die alte Karte zeigte alle auf einmal, und genau das
 * machte das Bearbeiten muehsam. Die Teile selbst (Netze, Angebot, Kontakt)
 * sind dieselben wie vorher; neu ist nur, wo sie stehen.
 */

type Aendern = (aenderung: BestellAenderung) => Promise<void>

interface Grund {
  b: Bestellung
  onAendern: Aendern
  onFertig: () => void
}

/** Ein Datum, das beim Verlassen des Feldes speichert (wie in der alten Karte). */
function Datum({ id, wert, text, onSpeichern }: { id: string; wert?: string; text: string; onSpeichern: (w: string) => Promise<void> }) {
  const [entwurf, setEntwurf] = useState(wert ?? '')
  return (
    <label className="adialog__feld" htmlFor={id}>
      <span>{text}</span>
      <input id={id} className="input" type="date" value={entwurf}
        onChange={(e) => setEntwurf(e.target.value)}
        onBlur={() => { if (entwurf !== (wert ?? '')) void onSpeichern(entwurf) }} />
    </label>
  )
}

export function KundeDialog({ b, onAendern, onFertig }: Grund) {
  const { t, ort } = useSprache()
  return (
    <>
      <h3>{t.aTermine}</h3>
      <div className="adialog__zweier">
        <Datum id={`kt-${b.id}`} wert={b.klaerungTermin} text={t.klaerungTermin}
          onSpeichern={(w) => onAendern({ klaerungTermin: w })} />
        <Datum id={`mt-${b.id}`} wert={b.montageTermin} text={t.montageTermin}
          onSpeichern={(w) => onAendern({ montageTermin: w })} />
      </div>
      <KontaktEditor bestellung={b} onSpeichern={async (a) => { await onAendern(a); onFertig() }} onAbbrechen={onFertig} />
      {b.kunde.bemerkung && (
        <>
          <h3>{t.aBemerkungKunde}</h3>
          <p className="adialog__text">{b.kunde.bemerkung}</p>
        </>
      )}
      <p className="fdialog__hinweis">
        {t.eingang} {datum(b.eingang, ort)}
        {b.geaendert !== b.eingang && ` · ${t.zuletztGeaendert} ${datum(b.geaendert, ort)}`}
        {b.zusageAm && ` · ${t.zugesagtMarke} ${tag(b.zusageAm, ort)}`}
      </p>
    </>
  )
}

/**
 * Netze und Preise. Steht der Preis noch nicht fest, ist das Angebot der
 * Inhalt - das ist die Arbeit in der Phase «Angebot erstellen». Danach die
 * Netze als Liste mit den beiden Wegen hinein: Netze aendern, Preis aendern.
 */
export function NetzeDialog({ b, onAendern, montageProNetz }: Grund & { montageProNetz: number }) {
  const { t, ort } = useSprache()
  const [netzeBearbeiten, setNetzeBearbeiten] = useState(false)
  const [preiseBearbeiten, setPreiseBearbeiten] = useState(false)
  const abschnitt = abschnittFuer(b)
  const preisOffen = preisAenderbar(b, abschnitt)
  const montage = montageBetrag(b)
  const differenz = zahlungsdifferenz(b)

  if (netzeBearbeiten) {
    return (
      <NetzEditor
        katalog={b.art === 'bestellung'}
        positionen={b.positionen}
        montageChf={montage}
        montageProNetz={montageProNetz}
        onSpeichern={async (positionen: BestellPosition[], montageChf: number) => {
          await onAendern({ positionen, montageChf })
          setNetzeBearbeiten(false)
        }}
        onAbbrechen={() => setNetzeBearbeiten(false)}
      />
    )
  }

  if (preisOffen && (!b.preiseFestgelegtAm || preiseBearbeiten)) {
    return (
      <Angebot
        bestellung={b}
        onSpeichern={async (a) => { await onAendern(a); setPreiseBearbeiten(false) }}
        onAbbrechen={preiseBearbeiten ? () => setPreiseBearbeiten(false) : undefined}
      />
    )
  }

  return (
    <div className="admin__positionen">
      {b.positionen.length > 0 ? (
        <table>
          <tbody>
            {b.positionen.map((p, i) => (
              <tr key={`${b.id}-${i}`}>
                <td>
                  {p.menge}× {p.bezeichnung}
                  {positionDetail(p) && <span className="admin__detail"> {positionDetail(p)}</span>}
                </td>
                <td className="admin__preis">{formatChf(p.preisChf * p.menge)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="admin__detail">{t.keineNetzeErfasst}</p>
      )}
      <p className="admin__summe">
        <span>
          {t.netzeSumme} {formatChf(positionenSumme(b.positionen))}
          {montage > 0 && ` · ${t.montageSumme} ${formatChf(montage)}`}
          {b.anfahrt && ` · ${t.anfahrtSumme} ${(b.anfahrtChf ?? 0) > 0 ? formatChf(b.anfahrtChf ?? 0) : t.kostenlos}`}
          {b.rabattChf ? ` · ${b.rabattText || t.rabattSumme} −${formatChf(b.rabattChf)}` : ''} · {zahlungstext(b, t, ort)}
          {b.zahlungswunsch && ` · ${t.ratenwunsch}`}
        </span>
        <strong>{formatChf(b.summeChf)}</strong>
      </p>
      {differenz !== null && (
        <p className="admin__abweichung">
          {fuelle(t.achtungBezahlt, {
            bezahlt: formatChf(b.bezahlung!.betragChf),
            summe: formatChf(b.summeChf),
            richtung: differenz > 0 ? t.offenRichtung : t.zuVielRichtung,
            differenz: formatChf(Math.abs(differenz)),
          })}
        </p>
      )}
      {b.preiseFestgelegtAm && (
        <p className="fdialog__hinweis">
          {t.preiseFestgelegtAm} {tag(b.preiseFestgelegtAm, ort)}
          {PREISPHASEN.includes(abschnitt) && bezahltAm(b) && ` · ${t.preisGesperrtSatz}`}
        </p>
      )}
      <div className="fdialog__fuss">
        <button type="button" className="btn btn--quiet" onClick={() => setNetzeBearbeiten(true)}>{t.netzeBearbeiten}</button>
        {preisOffen && b.preiseFestgelegtAm && (
          <button type="button" className="btn btn--quiet" onClick={() => setPreiseBearbeiten(true)}>
            {abschnitt === 'offerte' ? t.knopfPreiseAendern : t.knopfPreisAendern}
          </button>
        )}
      </div>
    </div>
  )
}

type Stempel = 'ausgemessen' | 'offerteVersendet' | 'zusage' | 'bestellt' | 'versand' | 'ausgeliefert' | 'bezahlt'

/**
 * Der Ablauf als Liste von Haken mit Datum. Ein Haken stempelt «heute»,
 * weggenommen loescht er das Datum - so wie die Knoepfe der alten Karte.
 * Die Phase selbst bleibt beim Menuepunkt «Naechster Schritt»: Ein Haken
 * hier soll keinen Auftrag still in eine andere Gruppe schieben.
 */
export function AblaufDialog({ b, onAendern, onFertig }: Grund) {
  const { t, ort } = useSprache()
  const zeilen: { id: Stempel; text: string; am?: string; nur?: boolean }[] = [
    { id: 'ausgemessen', text: t.ausgemessen, am: b.ausgemessenAm, nur: b.art === 'anfrage' },
    { id: 'offerteVersendet', text: t.aOfferteGesendet, am: b.offerteAm },
    { id: 'zusage', text: t.aZusageKunde, am: b.zusageAm },
    { id: 'bestellt', text: t.bestelltBeiBora, am: b.bestelltAm },
    { id: 'versand', text: t.unterwegs, am: b.versandAm },
    { id: 'ausgeliefert', text: t.aAusgeliefert, am: b.ausgeliefertAm },
    { id: 'bezahlt', text: t.aKundeBezahlt, am: b.bezahltAm },
  ]
  const start = Object.fromEntries(zeilen.map((z) => [z.id, Boolean(z.am)])) as Record<Stempel, boolean>
  const [haken, setHaken] = useState(start)
  const [sendung, setSendung] = useState(b.sendungsnummer ?? '')
  const [kommentar, setKommentar] = useState(b.zahlungKommentar ?? '')
  const [sendet, setSendet] = useState(false)

  const speichern = async () => {
    const aenderung: BestellAenderung = {}
    for (const z of zeilen) if (haken[z.id] !== start[z.id]) aenderung[z.id] = haken[z.id]
    if (sendung.trim() !== (b.sendungsnummer ?? '')) aenderung.sendungsnummer = sendung.trim()
    if (kommentar.trim() !== (b.zahlungKommentar ?? '')) aenderung.zahlungKommentar = kommentar.trim()
    if (Object.keys(aenderung).length === 0) return onFertig()
    setSendet(true)
    try {
      await onAendern(aenderung)
      onFertig()
    } catch {
      setSendet(false)
    }
  }

  return (
    <>
      <p className="fdialog__hinweis">{t.aAblaufSatz}</p>
      <ul className="aablauf">
        <li className="aablauf__zeile aablauf__zeile--fest">
          <span className="aablauf__punkt aablauf__punkt--an" />
          <span>{t.aAnfrageEingegangen}</span>
          <span className="aablauf__datum">{tag(b.eingang, ort)}</span>
        </li>
        {zeilen.filter((z) => z.nur !== false).map((z) => (
          <li key={z.id} className="aablauf__zeile">
            <input id={`ab-${b.id}-${z.id}`} type="checkbox" checked={haken[z.id]}
              onChange={(e) => setHaken((h) => ({ ...h, [z.id]: e.target.checked }))} />
            <label htmlFor={`ab-${b.id}-${z.id}`}>{z.text}</label>
            <span className="aablauf__datum">
              {haken[z.id] ? (z.am && start[z.id] ? tag(z.am, ort) : tag(new Date().toISOString(), ort)) : '–'}
            </span>
            {z.id === 'versand' && (
              <input className="input aablauf__sendung" placeholder={t.sendungsnummer} value={sendung}
                onChange={(e) => setSendung(e.target.value)} aria-label={t.sendungsnummer} />
            )}
          </li>
        ))}
      </ul>
      {b.bezahlung?.status === 'bezahlt' && (
        <p className="fdialog__hinweis">
          {fuelle(t.aOnlineBezahlt, { betrag: formatChf(b.bezahlung.betragChf), datum: tag(b.bezahlung.zeitpunkt, ort) })}
        </p>
      )}
      <label className="adialog__feld adialog__feld--breit">
        <span>{t.zahlungKommentar}</span>
        <input className="input" value={kommentar} maxLength={200} onChange={(e) => setKommentar(e.target.value)} />
      </label>
      <div className="fdialog__fuss">
        <button type="button" className="btn btn--quiet" onClick={onFertig} disabled={sendet}>{t.abbrechen}</button>
        <button type="button" className="btn" onClick={speichern} disabled={sendet}>{t.speichern}</button>
      </div>
    </>
  )
}

export function NotizDialog({ b, onAendern, onFertig }: Grund) {
  const { t } = useSprache()
  const [notiz, setNotiz] = useState(b.notiz ?? '')
  return (
    <>
      <textarea className="input" rows={5} value={notiz} onChange={(e) => setNotiz(e.target.value)} aria-label={t.interneNotiz} />
      {b.kunde.bemerkung && (
        <>
          <h3>{t.aBemerkungKunde}</h3>
          <p className="adialog__text">{b.kunde.bemerkung}</p>
        </>
      )}
      <div className="fdialog__fuss">
        <button type="button" className="btn btn--quiet" onClick={onFertig}>{t.abbrechen}</button>
        <button type="button" className="btn" disabled={notiz === (b.notiz ?? '')}
          onClick={async () => { await onAendern({ notiz }); onFertig() }}>{t.notizSpeichern}</button>
      </div>
    </>
  )
}

/** Der Grund gehoert zur Absage - sonst saehe das Archiv aus, als sagte jeder zweite Kunde ab. */
export function AbsageDialog({ onAendern, onFertig }: Omit<Grund, 'b'>) {
  const { t } = useSprache()
  return (
    <>
      <p>{t.absageWarum}</p>
      <div className="adialog__wahl">
        {ABSAGE_GRUENDE.map((grund) => (
          <button key={grund} type="button" className="btn btn--quiet"
            onClick={async () => { await onAendern({ status: 'abgesagt', absageGrund: grund }); onFertig() }}>
            {grundText(grund, t)}
          </button>
        ))}
      </div>
      <div className="fdialog__fuss">
        <button type="button" className="btn btn--quiet" onClick={onFertig}>{t.abbrechen}</button>
      </div>
    </>
  )
}

export function LoeschDialog({ onLoeschen, onFertig }: { onLoeschen: () => void; onFertig: () => void }) {
  const { t } = useSprache()
  return (
    <>
      <p>{t.endgueltigLoeschen}</p>
      <div className="fdialog__fuss">
        <button type="button" className="btn btn--quiet" onClick={onFertig}>{t.abbrechen}</button>
        <button type="button" className="btn admin__gefahr" onClick={() => { onLoeschen(); onFertig() }}>{t.jaDatenEntfernen}</button>
      </div>
    </>
  )
}

/**
 * Die Bitte um eine Bewertung. Die Nachricht ist immer Deutsch, auch wenn
 * die Maske tuerkisch ist: Sie geht an die Kundschaft.
 */
export function BewertungDialog({ b }: { b: Bestellung }) {
  const { t } = useSprache()
  const [kopiert, setKopiert] = useState(false)
  const text =
    `Guten Tag ${b.kunde.name}, danke für Ihr Vertrauen! Wenn Sie mit unseren ` +
    `Plissees zufrieden sind, freuen wir uns sehr über eine kurze Bewertung – ` +
    `das dauert eine Minute und hilft uns mehr als alles andere: ${operator.reviewUrl}`
  const nummer = whatsappNummer(b.kunde.telefon)
  return (
    <>
      <p className="fdialog__hinweis">{t.bewertungSatz}</p>
      <div className="adialog__wahl">
        <a className="btn btn--quiet" href={operator.reviewUrl} target="_blank" rel="noreferrer">
          {operator.reviewUrl.replace('https://', '')}
        </a>
        <button type="button" className="btn btn--quiet" onClick={() => {
          navigator.clipboard?.writeText(operator.reviewUrl).then(
            () => { setKopiert(true); setTimeout(() => setKopiert(false), 2000) },
            () => {},
          )
        }}>
          {kopiert ? t.bewertungKopiert : t.bewertungKopieren}
        </button>
        {nummer && (
          <a className="btn" href={`https://wa.me/${nummer}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
            {t.bewertungWhatsapp}
          </a>
        )}
      </div>
    </>
  )
}
