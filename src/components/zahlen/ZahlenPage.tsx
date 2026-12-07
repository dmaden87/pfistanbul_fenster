import { useCallback, useEffect, useState } from 'react'
import { kostensaetzeLaden } from '../../lib/einstellungen'
import type {
  Abrechnung, AdminStatus, Auslage, BestellAenderung, Bestellung, KostenPosten,
} from '../../types'
import {
  adminStatus, aendereAbrechnung, aendereAuslage, aendereBestellung, anmelden,
  entferneAbrechnung, entferneAuslage, entferneBestellung, ladeAbrechnungen, ladeAuslagen, ladeBestellungen,
  legeAbrechnungAn, legeAuslageAn,
} from '../../lib/adminApi'
import { formatChf } from '../../lib/format'
import { shopConfig } from '../../data/shopConfig'
import { abschnittFuer, bezahltAm } from '../../lib/phasen'
import {
  abgerechneteAuslagen, abschlussSchritte, abschnitte, forecast, kennzahlen, naechsteAbrechnungsnummer,
  type Periode,
} from '../../lib/pl'
import { zweierEntwurf, zweierZahlen } from '../../lib/finanzen'
import { AuslagenListe } from './AuslagenListe'
import { SprachRahmen } from '../admin/SprachRahmen'
import { AdminBereiche, type AdminBereich } from '../admin/AdminBereiche'
import { BestellKarte } from '../admin/BestellKarte'
import { Offerte } from '../admin/Offerte'
import { Quittung } from '../admin/Quittung'
import { Bestellauftrag } from '../admin/Bestellauftrag'
import { fuelle, useSprache } from '../admin/sprache'
import { AuftragsListe } from '../finanzen/AuftragsListe'
import { KostenDialog } from '../finanzen/KostenDialog'
import { Abrechnen, type Erstellen } from '../finanzen/Abrechnen'
import { Dialog } from '../finanzen/Dialog'
import '../admin/AdminPage.css'
import './ZahlenPage.css'
import '../finanzen/Finanzen.css'

/**
 * Der Bereich "Finanzen".
 *
 * SEIT DEZEMBER 2026 OHNE BORA UND OHNE PAKETE. Von oben nach unten, wie
 * Deniz es gezeichnet hat:
 *
 *  1. Die Auftraege in drei Reitern, je mit "Kosten begleichen" (wer von
 *     uns hat den Lieferanten bezahlt) und "Details bearbeiten" (dieselbe
 *     Karte wie unter Auftraege).
 *  2. Die Betriebsausgaben, wie bisher.
 *  3. Abrechnen: Wer vorgeleistet hat, bekommt es zurueck, der Rest geht
 *     halbe-halbe. Wer einkassiert hat, ueberweist dem anderen.
 *  4. Die Kennzahlen, unveraendert, ganz unten.
 *
 * Gerechnet wird bei jedem Laden neu aus den Bestellungen. Die Rechnung
 * steht in src/lib/finanzen.ts (neu) und src/lib/pl.ts (Kennzahlen).
 */

interface Props {
  /** Zur Webseite. */
  onBack: () => void
  onWechsel: (bereich: AdminBereich) => void
}

interface OffenesBlatt {
  ids: string[]
  art: 'anfrage' | 'bestellung'
  nummer: string
}

function ZahlenMaske({ onBack, onWechsel }: Props) {
  const { t } = useSprache()
  const PERIODEN: { wert: Periode; titel: string }[] = [
    { wert: 'ytd', titel: t.zJahrBisHeute },
    { wert: 'total', titel: t.zTotal },
  ]
  const [status, setStatus] = useState<AdminStatus | null>(null)
  const [bestellungen, setBestellungen] = useState<Bestellung[]>([])
  const [auslagen, setAuslagen] = useState<Auslage[]>([])
  const [abrechnungen, setAbrechnungen] = useState<Abrechnung[]>([])
  const [passwort, setPasswort] = useState('')
  const [fehler, setFehler] = useState<string | null>(null)
  const [laedt, setLaedt] = useState(true)
  const [sendet, setSendet] = useState(false)
  const [periode, setPeriode] = useState<Periode>('ytd')
  const [kostenFuer, setKostenFuer] = useState<string | null>(null)
  const [detailsFuer, setDetailsFuer] = useState<string | null>(null)
  const [offeneOfferte, setOffeneOfferte] = useState<string | null>(null)
  const [offeneQuittung, setOffeneQuittung] = useState<string | null>(null)
  const [blatt, setBlatt] = useState<OffenesBlatt | null>(null)

  const laden = useCallback(async () => {
    setLaedt(true)
    try {
      const s = await adminStatus()
      setStatus(s)
      if (s.angemeldet) {
        /*
         * Die Kostensaetze NEU und angemeldet laden: Ohne Anmeldung liefert
         * der Server nur die aktuelle Fassung, und abgewickelte Auftraege
         * rechnen mit der, die damals galt.
         */
        const [b, a, ab] = await Promise.all([
          ladeBestellungen(), ladeAuslagen(), ladeAbrechnungen(), kostensaetzeLaden(true),
        ])
        setBestellungen(b)
        setAuslagen(a)
        setAbrechnungen(ab)
      }
      setFehler(null)
    } catch (f) {
      /* Den eigenen Satz setzt die Anzeige - sonst haengt `laden` an den Texten. */
      setFehler(f instanceof Error ? f.message : 'laden')
    }
    setLaedt(false)
  }, [])

  useEffect(() => { void laden() }, [laden])

  const schliesseKosten = useCallback(() => setKostenFuer(null), [])
  const schliesseDetails = useCallback(() => setDetailsFuer(null), [])

  const handleAnmelden = async (e: React.FormEvent) => {
    e.preventDefault()
    setSendet(true)
    setFehler(null)
    try {
      await anmelden(passwort)
      setPasswort('')
      await laden()
    } catch (f) {
      setFehler(f instanceof Error ? f.message : t.zAnmeldungFehler)
    }
    setSendet(false)
  }

  if (laedt && !status) {
    return <section className="section zahlen"><div className="shell"><p>{t.laedt}</p></div></section>
  }

  if (!status?.angemeldet) {
    return (
      <section className="section zahlen">
        <div className="shell admin__schmal">
          <h1>{t.zahlenTitel}</h1>
          <form className="admin__anmeldung" onSubmit={handleAnmelden}>
            <div className="field">
              <label className="field__label" htmlFor="zahlen-passwort">{t.passwort}</label>
              <input id="zahlen-passwort" className="input" type="password"
                autoComplete="current-password" value={passwort}
                onChange={(e) => setPasswort(e.target.value)} />
            </div>
            {fehler && <p className="form-status form-status--error">{fehler === 'laden' ? t.zDatenFehler : fehler}</p>}
            <button type="submit" className="btn" disabled={sendet || passwort.length === 0}>
              {sendet ? t.wirdGeprueft : t.anmelden}
            </button>
          </form>
          <button type="button" className="btn btn--quiet" onClick={onBack}>{t.zurueckZurSeite}</button>
        </div>
      </section>
    )
  }

  /* --- Schreiben ---------------------------------------------------------- */

  /**
   * Aendert eine Bestellung und uebernimmt die Antwort des Servers - wie im
   * Bereich Auftraege. Der Server rechnet Summen selbst.
   */
  const handleAendern = async (id: string, aenderung: BestellAenderung) => {
    try {
      const neu = await aendereBestellung(id, aenderung)
      setBestellungen((liste) => liste.map((b) => (b.id === id ? neu : b)))
    } catch (f) {
      setFehler(f instanceof Error ? f.message : t.zSpeichernSchiefgelaufen)
      await laden()
      throw f
    }
  }

  const handleLoeschen = async (id: string) => {
    setDetailsFuer(null)
    setBestellungen((liste) => liste.filter((b) => b.id !== id))
    try {
      await entferneBestellung(id)
    } catch (f) {
      setFehler(f instanceof Error ? f.message : t.zSpeichernSchiefgelaufen)
      await laden()
    }
  }

  const kostenSpeichern = async (id: string, kosten: KostenPosten[]) => {
    const neu = await aendereBestellung(id, { kosten })
    setBestellungen((liste) => liste.map((b) => (b.id === id ? neu : b)))
  }

  /**
   * Aus der Auswahl einen Entwurf machen.
   *
   * ZUERST DER STATUS. Ein Auftrag, der beim Ankreuzen noch nicht
   * ausgeliefert oder bezahlt war, gilt mit dem Abrechnen als ausgeliefert,
   * montiert und bezahlt - so hat Deniz es entschieden, und so wird es
   * gespeichert, bevor die Abrechnung entsteht. Geht danach etwas schief,
   * ist der Auftrag nur ausgeliefert, nicht doppelt abgerechnet.
   */
  const erstellen = async ({ auftraege, auslagen: ausgaben, einkassiertVon }: Erstellen) => {
    setSendet(true)
    setFehler(null)
    try {
      const aktuell: Bestellung[] = []
      for (const b of auftraege) {
        const aenderung: BestellAenderung = {}
        if (!(b.status === 'ausliefern' && b.ausgeliefertAm)) {
          aenderung.status = 'ausliefern'
          if (!b.ausgeliefertAm) aenderung.ausgeliefert = true
        }
        if (!bezahltAm(b)) aenderung.bezahlt = true
        if (Object.keys(aenderung).length === 0) { aktuell.push(b); continue }
        const neu = await aendereBestellung(b.id, aenderung)
        setBestellungen((l) => l.map((x) => (x.id === b.id ? neu : x)))
        aktuell.push(neu)
      }
      const e = zweierEntwurf(aktuell, ausgaben, einkassiertVon)
      const neu = await legeAbrechnungAn({
        nummer: naechsteAbrechnungsnummer(abrechnungen),
        modell: 'zweier',
        einkassiertVon,
        auftraege: e.auftraege,
        posten: e.posten,
        ...zweierZahlen(e.auftraege, e.posten, einkassiertVon),
      })
      setAbrechnungen((l) => [neu, ...l])
    } catch (f) {
      setFehler(f instanceof Error ? f.message : t.zSpeichernSchiefgelaufen)
    }
    setSendet(false)
  }

  /**
   * Den Entwurf abschliessen: erst die Posten als zurueckbezahlt vermerken,
   * dann die Abrechnung festschreiben. Was zu schreiben ist, rechnet pl.ts
   * (abschlussSchritte) - ein Schreibvorgang je Auftrag, nie je Posten.
   */
  const abschliessen = async (a: Abrechnung) => {
    setSendet(true)
    setFehler(null)
    try {
      const schritte = abschlussSchritte(a, bestellungen)
      for (const id of schritte.auslagen) {
        const neu = await aendereAuslage(id, { bezahlt: true })
        setAuslagen((l) => l.map((x) => (x.id === id ? neu : x)))
      }
      for (const { bestellungId, kosten } of schritte.kosten) {
        await kostenSpeichern(bestellungId, kosten)
      }
      const fertig = await aendereAbrechnung(a.id, { erledigt: true })
      setAbrechnungen((l) => l.map((x) => (x.id === a.id ? fertig : x)))
    } catch (f) {
      setFehler(f instanceof Error ? f.message : t.zSpeichernSchiefgelaufen)
    }
    setSendet(false)
  }

  const verwerfen = async (a: Abrechnung) => {
    setSendet(true)
    setFehler(null)
    try {
      await entferneAbrechnung(a.id)
      setAbrechnungen((l) => l.filter((x) => x.id !== a.id))
    } catch (f) {
      setFehler(f instanceof Error ? f.message : t.zSpeichernSchiefgelaufen)
    }
    setSendet(false)
  }

  const notizSpeichern = async (a: Abrechnung, notiz: string) => {
    try {
      const neu = await aendereAbrechnung(a.id, { notiz })
      setAbrechnungen((l) => l.map((x) => (x.id === a.id ? neu : x)))
    } catch (f) {
      setFehler(f instanceof Error ? f.message : t.zSpeichernSchiefgelaufen)
    }
  }

  /* --- Druckansichten aus der Karte, wie unter Auftraege --------------------- */

  const offerte = offeneOfferte ? bestellungen.find((b) => b.id === offeneOfferte) : undefined
  if (offerte) {
    return <section className="section"><div className="shell">
      <Offerte bestellung={offerte} onZurueck={() => setOffeneOfferte(null)} />
    </div></section>
  }
  const quittung = offeneQuittung ? bestellungen.find((b) => b.id === offeneQuittung) : undefined
  if (quittung) {
    return <section className="section"><div className="shell">
      <Quittung bestellung={quittung} onZurueck={() => setOffeneQuittung(null)} />
    </div></section>
  }
  if (blatt) {
    return <section className="section"><div className="shell">
      <Bestellauftrag bestellungen={bestellungen.filter((b) => blatt.ids.includes(b.id))}
        art={blatt.art} nummer={blatt.nummer} onZurueck={() => setBlatt(null)} />
    </div></section>
  }

  /* --- Gerechnet wird hier, bei jedem Laden neu ---------------------------- */

  const perioden = abschnitte(bestellungen, auslagen, periode)
  const k = kennzahlen(bestellungen, auslagen, abrechnungen)
  const aussicht = forecast(bestellungen)
  const kostenAuftrag = kostenFuer ? bestellungen.find((b) => b.id === kostenFuer) : undefined
  const detailAuftrag = detailsFuer ? bestellungen.find((b) => b.id === detailsFuer) : undefined

  return (
    <section className="section zahlen">
      <div className="shell">
        <AdminBereiche aktiv="finanzen" onWechsel={onWechsel} onAktualisieren={() => void laden()} />
        <h1 className="visually-hidden">{t.zahlenTitel}</h1>

        {status.demo === true && (
          <p className="zahlen__demo">{t.zahlenDemo}</p>
        )}
        {fehler && <p className="form-status form-status--error">{fehler === 'laden' ? t.zDatenFehler : fehler}</p>}

        <AuftragsListe bestellungen={bestellungen} abrechnungen={abrechnungen}
          onKosten={setKostenFuer} onDetails={setDetailsFuer} />

        <AuslagenListe
          auslagen={auslagen}
          abgerechnet={abgerechneteAuslagen(abrechnungen)}
          onAnlegen={async (neu) => {
            const a = await legeAuslageAn(neu)
            setAuslagen((l) => [a, ...l])
          }}
          onAendern={async (id, teil) => {
            const a = await aendereAuslage(id, teil)
            setAuslagen((l) => l.map((x) => (x.id === id ? a : x)))
          }}
          onEntfernen={async (id) => {
            await entferneAuslage(id)
            setAuslagen((l) => l.filter((x) => x.id !== id))
          }}
        />

        <Abrechnen
          bestellungen={bestellungen}
          auslagen={auslagen}
          abrechnungen={abrechnungen}
          sendet={sendet}
          onKosten={setKostenFuer}
          onErstellen={erstellen}
          onAbschliessen={abschliessen}
          onVerwerfen={verwerfen}
          onNotiz={notizSpeichern}
        />

        <h2 className="fkennzahlen__titel">{t.fKennzahlen}</h2>
        {/* --- Kennzahlen ---------------------------------------------------- */}
        <div className="kennzahlen">
          <div className="kennzahl">
            <span className="kennzahl__titel">{t.zTotalErloes}</span>
            <strong className="kennzahl__wert">{formatChf(k.erloesChf)}</strong>
            <span className="kennzahl__zusatz">
              {t.zTotalErloesSatz}
            </span>
            <dl className="kennzahl__teile">
              <div title={t.zCashedHilfe}>
                <dt>{t.zCashed}</dt><dd>{formatChf(k.cashedChf)}</dd>
              </div>
              <div title={t.zDebitHilfe}>
                <dt>{t.zDebit}</dt><dd>{formatChf(k.debitChf)}</dd>
              </div>
              <div title={t.zInArbeitHilfe}>
                <dt>{t.zInArbeit}</dt><dd>{formatChf(k.inArbeitChf)}</dd>
              </div>
            </dl>
          </div>

          <div className="kennzahl">
            <span className="kennzahl__titel">{t.zBetriebsergebnis}</span>
            <strong className="kennzahl__wert">{formatChf(k.betriebsergebnisChf)}</strong>
            <span className="kennzahl__zusatz">
              {t.zBetriebsergebnisSatz}
            </span>
            <dl className="kennzahl__teile">
              <div><dt>{t.zRentabilitaet}</dt><dd>{k.rentabilitaet === null ? '–' : `${k.rentabilitaet} %`}</dd></div>
            </dl>
          </div>

          <div className="kennzahl">
            <span className="kennzahl__titel">{t.zErgebnisReal}</span>
            <strong className="kennzahl__wert">{formatChf(k.realErgebnisChf)}</strong>
            <span className="kennzahl__zusatz">
              {t.zErgebnisRealSatz}
            </span>
          </div>

          <div className="kennzahl">
            <span className="kennzahl__titel">{t.zTotalKosten}</span>
            <strong className="kennzahl__wert">{formatChf(k.kostenChf)}</strong>
            <span className="kennzahl__zusatz">
              {t.zWare} {formatChf(k.warenkostenChf)} · {t.zBetrieb} {formatChf(k.betriebskostenChf)}
            </span>
            <dl className="kennzahl__teile">
              <div title={t.zBezahltHilfe}>
                <dt>{t.zBezahlt}</dt><dd>{formatChf(k.bezahltKostenChf)}</dd>
              </div>
              <div title={t.zCreditHilfe}>
                <dt>{t.zCredit}</dt><dd>{formatChf(k.creditChf)}</dd>
              </div>
              <div title={t.zOhneBelegHilfe}>
                <dt>{t.zOhneBeleg}</dt><dd>{formatChf(k.ohneBelegChf)}</dd>
              </div>
            </dl>
          </div>

          <div className="kennzahl">
            <span className="kennzahl__titel">{t.zFunnel}</span>
            <strong className="kennzahl__wert">{formatChf(k.funnelChf)}</strong>
            <span className="kennzahl__zusatz">
              {fuelle(t.zFunnelSatz, { n: k.funnelAnzahl, m: k.funnelNetze })}
            </span>
            <dl className="kennzahl__teile">
              <div><dt>{t.zKosten}</dt><dd>{formatChf(k.funnelKostenChf)}</dd></div>
              <div><dt>{t.zMarge}</dt><dd>{formatChf(k.funnelMargeChf)}</dd></div>
            </dl>
          </div>

          {/*
            STUECK, NICHT FRANKEN. Alle anderen Kacheln zeigen Geld; wie viele
            Netze dahinterstehen, stand bisher nur in den Tabellen verstreut.
          */}
          <div className="kennzahl">
            <span className="kennzahl__titel">{t.zNetzeUndAuftraege}</span>
            <strong className="kennzahl__wert">{k.auftraegeNetze + k.funnelNetze}</strong>
            <span className="kennzahl__zusatz">
              {fuelle(t.zNetzeUndAuftraegeSatz, { auftraege: k.auftraegeAnzahl + k.funnelAnzahl })}
            </span>
            <dl className="kennzahl__teile">
              <div>
                <dt>{t.zFest}</dt>
                <dd>{fuelle(t.zStueckSatz, { a: k.auftraegeAnzahl, n: k.auftraegeNetze })}</dd>
              </div>
              <div>
                <dt>{t.zFunnel}</dt>
                <dd>{fuelle(t.zStueckSatzFunnel, { a: k.funnelAnzahl, n: k.funnelNetze })}</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* --- Perioden ------------------------------------------------------ */}
        <div className="zahlen__block">
          <div className="zahlen__blockkopf">
            <h2>{t.zAuftraegeIst}</h2>
            <div className="zahlen__schalter">
              {PERIODEN.map((p) => (
                <button key={p.wert} type="button"
                  className={`btn btn--sm${periode === p.wert ? '' : ' btn--ghost'}`}
                  onClick={() => setPeriode(p.wert)}>
                  {p.titel}
                </button>
              ))}
            </div>
          </div>
          <div className="zahlen__rollen"><table className="zahlen__tabelle">
            <thead>
              <tr>
                <th>{t.zAbschnitt}</th>
                <th className="zahlen__zahl">{t.zAuftraege}</th>
                <th className="zahlen__zahl">{t.netzeMehrzahl}</th>
                <th className="zahlen__zahl">{t.zErloes}</th>
                <th className="zahlen__zahl">{t.zEinkassiert}</th>
                <th className="zahlen__zahl">{t.zOffen}</th>
                <th className="zahlen__zahl">{t.zInArbeit}</th>
                <th className="zahlen__zahl">{t.zWarenkosten}</th>
                <th className="zahlen__zahl">{t.zBetriebskosten}</th>
                <th className="zahlen__zahl">{t.zErgebnis}</th>
              </tr>
            </thead>
            <tbody>
              {perioden.map((a) => (
                <tr key={a.schluessel}>
                  <td data-titel={t.zAbschnitt}>
                    {periode === 'total'
                      ? t.zAbschnittTotal
                      : fuelle(t.zAbschnittJahr, { jahr: a.schluessel })}
                  </td>
                  <td data-titel={t.zAuftraege} className="zahlen__zahl">{a.anzahl}</td>
                  <td data-titel={t.netzeMehrzahl} className="zahlen__zahl">{a.netzZahl}</td>
                  <td data-titel={t.zErloes} className="zahlen__zahl">{formatChf(a.erloesChf)}</td>
                  <td data-titel={t.zEinkassiert} className="zahlen__zahl">{formatChf(a.einkassiertChf)}</td>
                  <td data-titel={t.zOffen} className="zahlen__zahl">{formatChf(a.offenChf)}</td>
                  <td data-titel={t.zInArbeit} className="zahlen__zahl">{formatChf(a.erwartetChf)}</td>
                  <td data-titel={t.zWarenkosten} className="zahlen__zahl">{formatChf(a.kostenChf)}</td>
                  <td data-titel={t.zBetriebskosten} className="zahlen__zahl">{formatChf(a.betriebskostenChf)}</td>
                  <td data-titel={t.zErgebnis} className="zahlen__zahl">
                    <strong>{formatChf(a.ergebnisChf)}</strong>
                  </td>
                </tr>
              ))}
              {perioden.length === 0 && (
                <tr><td colSpan={10}>{t.zKeineAuftraege}</td></tr>
              )}
            </tbody>
          </table></div>
          <p className="zahlen__hinweis">{t.zIstSatz}</p>
        </div>

        {/* --- Forecast ------------------------------------------------------ */}
        <div className="zahlen__block">
          <h2>{t.zFunnelTitel}</h2>
          <div className="zahlen__rollen"><table className="zahlen__tabelle">
            <thead>
              <tr>
                <th>{t.zStand}</th>
                <th className="zahlen__zahl">{t.zAnfragen}</th>
                <th className="zahlen__zahl">{t.netzeMehrzahl}</th>
                <th className="zahlen__zahl">{t.zErloesErwartet}</th>
                <th className="zahlen__zahl">{t.zKostenErwartet}</th>
                <th className="zahlen__zahl">{t.zMargeErwartet}</th>
              </tr>
            </thead>
            <tbody>
              {aussicht.map((f) => (
                <tr key={f.phase}>
                  <td data-titel={t.zStand}>{f.etikett}</td>
                  <td data-titel={t.zAnfragen} className="zahlen__zahl">{f.anzahl}</td>
                  <td data-titel={t.netzeMehrzahl} className="zahlen__zahl">{f.netzZahl}</td>
                  <td data-titel={t.zErloesErwartet} className="zahlen__zahl">{formatChf(f.erloesChf)}</td>
                  <td data-titel={t.zKostenErwartet} className="zahlen__zahl">{formatChf(f.kostenChf)}</td>
                  <td data-titel={t.zMargeErwartet} className="zahlen__zahl">
                    <strong>{formatChf(f.margeChf)}</strong>
                  </td>
                </tr>
              ))}
              {aussicht.length === 0
                ? <tr><td colSpan={6}>{t.zKeineAnfragen}</td></tr>
                : (
                  <tr className="zahlen__strich">
                    <td data-titel={t.zStand}><strong>{t.zZusammen}</strong></td>
                    <td data-titel={t.zAnfragen} className="zahlen__zahl">
                      <strong>{aussicht.reduce((s, f) => s + f.anzahl, 0)}</strong>
                    </td>
                    <td data-titel={t.netzeMehrzahl} className="zahlen__zahl">
                      <strong>{aussicht.reduce((s, f) => s + f.netzZahl, 0)}</strong>
                    </td>
                    <td data-titel={t.zErloesErwartet} className="zahlen__zahl">
                      <strong>{formatChf(aussicht.reduce((s, f) => s + f.erloesChf, 0))}</strong>
                    </td>
                    <td data-titel={t.zKostenErwartet} className="zahlen__zahl">
                      <strong>{formatChf(aussicht.reduce((s, f) => s + f.kostenChf, 0))}</strong>
                    </td>
                    <td data-titel={t.zMargeErwartet} className="zahlen__zahl">
                      <strong>{formatChf(aussicht.reduce((s, f) => s + f.margeChf, 0))}</strong>
                    </td>
                  </tr>
                )}
            </tbody>
          </table></div>
          <p className="zahlen__hinweis">{t.zFunnelHinweis}</p>
        </div>

      </div>

      {kostenAuftrag && (
        <KostenDialog bestellung={kostenAuftrag}
          onSpeichern={(kosten) => kostenSpeichern(kostenAuftrag.id, kosten)}
          onSchliessen={schliesseKosten} />
      )}
      {detailAuftrag && (
        <Dialog titel={t.fDetailsBearbeiten} untertitel={`${detailAuftrag.kunde.name} · ${detailAuftrag.referenz}`}
          breit onSchliessen={schliesseDetails}>
          <div className="admin fdetails">
            <BestellKarte
              bestellung={detailAuftrag}
              abschnitt={abschnittFuer(detailAuftrag)}
              paket={[detailAuftrag]}
              montageProNetz={shopConfig.montageChf}
              onAendern={handleAendern}
              onLoeschen={(id) => void handleLoeschen(id)}
              onOfferte={(id) => { setDetailsFuer(null); setOffeneOfferte(id) }}
              onQuittung={(id) => { setDetailsFuer(null); setOffeneQuittung(id) }}
              onBlatt={(ids, art, nummer) => { setDetailsFuer(null); setBlatt({ ids, art, nummer }) }}
            />
          </div>
        </Dialog>
      )}
    </section>
  )
}

export function ZahlenPage(props: Props) {
  return (
    <SprachRahmen>
      <ZahlenMaske {...props} />
    </SprachRahmen>
  )
}
