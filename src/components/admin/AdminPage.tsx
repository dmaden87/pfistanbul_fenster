import { useCallback, useEffect, useState } from 'react'
import { kostensaetzeLaden } from '../../lib/einstellungen'
import type { AdminStatus, Bestellung, BestellAenderung } from '../../types'
import { formatChf } from '../../lib/format'
import {
  abmelden,
  adminStatus,
  aendereBestellung,
  anmelden,
  demoZuruecksetzen,
  entferneBestellung,
  ladeBestellungen,
} from '../../lib/adminApi'
import { shopConfig } from '../../data/shopConfig'
import { Bestellauftrag } from './Bestellauftrag'
import { Offerte } from './Offerte'
import { Quittung } from './Quittung'
import { NeueBestellung } from './NeueBestellung'
import { SprachRahmen } from './SprachRahmen'
import { AdminBereiche, type AdminBereich } from './AdminBereiche'
import { useSprache } from './sprache'
import { AuftraegeListe, type MenueAktion } from '../auftraege/AuftraegeListe'
import {
  AblaufDialog,
  AbsageDialog,
  BewertungDialog,
  KundeDialog,
  LoeschDialog,
  NetzeDialog,
  NotizDialog,
} from '../auftraege/AuftragDialoge'
import { Dialog } from '../finanzen/Dialog'
import './AdminPage.css'
import '../finanzen/Finanzen.css'
import '../auftraege/Auftraege.css'

interface AdminPageProps {
  onBack: () => void
  /**
   * In einen der anderen Bereiche: Finanzen oder Einstellungen. Hier steht
   * das Verkaufs-CRM und nennt nur Erloese; Einkauf, Marge und offene Posten
   * stehen unter Finanzen.
   */
  onWechsel: (bereich: AdminBereich) => void
}

/**
 * Die Auftraege (Verkaufs-CRM). Seit Dezember 2026 eine kompakte Liste,
 * nach Phase gruppiert; bearbeitet wird in Fenstern hinter dem Menue einer
 * Zeile. Pakete gibt es nicht mehr: Jeder Auftrag geht einzeln zum
 * Lieferanten.
 */
/** Was gerade als Talon offen ist: ein Auftrag, als Preisanfrage oder Bestellung. */
interface OffenesBlatt {
  ids: string[]
  art: 'anfrage' | 'bestellung'
  nummer: string
}

/** Welches Fenster gerade ueber der Liste offen ist. */
type Fenster = { id: string; art: 'kunde' | 'netze' | 'ablauf' | 'notiz' | 'absagen' | 'loeschen' | 'bewertung' }

/**
 * Der Adminbereich. Die aeussere Huelle setzt nur den Sprachrahmen; die
 * Maske selbst steckt in AdminMaske, damit sie den Rahmen benutzen kann.
 */
export function AdminPage(props: AdminPageProps) {
  return (
    <SprachRahmen>
      <AdminMaske {...props} />
    </SprachRahmen>
  )
}

function AdminMaske({ onBack, onWechsel }: AdminPageProps) {
  const [status, setStatus] = useState<AdminStatus | null>(null)
  const [bestellungen, setBestellungen] = useState<Bestellung[]>([])
  const [passwort, setPasswort] = useState('')
  const [fehler, setFehler] = useState<string | null>(null)
  const [laedt, setLaedt] = useState(true)
  const [sendet, setSendet] = useState(false)
  const [erfassen, setErfassen] = useState(false)
  /** Welcher Talon gerade offen ist. */
  const [blatt, setBlatt] = useState<OffenesBlatt | null>(null)
  const [fenster, setFenster] = useState<Fenster | null>(null)
  /** Welche Bestellung gerade als Offerte angezeigt wird. */
  const [offeneOfferte, setOffeneOfferte] = useState<string | null>(null)
  /** Welche Bestellung gerade als Quittung angezeigt wird. */
  const [offeneQuittung, setOffeneQuittung] = useState<string | null>(null)
  const { t } = useSprache()

  const laden = useCallback(async () => {
    setFehler(null)
    try {
      /* Die Kostensaetze angemeldet nachladen – siehe ZahlenPage. */
      const [liste] = await Promise.all([ladeBestellungen(), kostensaetzeLaden(true)])
      setBestellungen(liste)
    } catch (f) {
      setFehler(f instanceof Error ? f.message : 'Die Liste konnte nicht geladen werden.')
    }
  }, [])

  useEffect(() => {
    let aktiv = true
    adminStatus()
      .then(async (s) => {
        if (!aktiv) return
        setStatus(s)
        if (s.angemeldet) await laden()
      })
      .catch((f) => aktiv && setFehler(f instanceof Error ? f.message : 'Der Server antwortet nicht.'))
      .finally(() => aktiv && setLaedt(false))
    return () => {
      aktiv = false
    }
  }, [laden])

  const handleAnmelden = async (event: React.FormEvent) => {
    event.preventDefault()
    setSendet(true)
    setFehler(null)
    try {
      await anmelden(passwort)
      setPasswort('')
      setStatus((s) => (s ? { ...s, angemeldet: true } : s))
      await laden()
    } catch (f) {
      setFehler(f instanceof Error ? f.message : 'Anmeldung fehlgeschlagen.')
    } finally {
      setSendet(false)
    }
  }

  /**
   * Aendert eine Bestellung und uebernimmt die Antwort des Servers, statt den
   * lokalen Stand fortzuschreiben. Der Server rechnet die Summe neu, sobald
   * Netze oder Montage angefasst werden; wer hier selbst weiterrechnete,
   * bekaeme frueher oder spaeter eine andere Zahl als die Datenbank.
   */
  const handleAendern = async (id: string, aenderung: BestellAenderung) => {
    try {
      const neuerStand = await aendereBestellung(id, aenderung)
      setBestellungen((liste) => liste.map((b) => (b.id === id ? neuerStand : b)))
    } catch (f) {
      setFehler(f instanceof Error ? f.message : 'Die Änderung konnte nicht gespeichert werden.')
      await laden()
      throw f
    }
  }

  const handleLoeschen = async (id: string) => {
    setBestellungen((liste) => liste.filter((b) => b.id !== id))
    try {
      await entferneBestellung(id)
    } catch (f) {
      setFehler(f instanceof Error ? f.message : 'Der Eintrag konnte nicht gelöscht werden.')
      await laden()
    }
  }

  if (laedt) {
    return (
      <section className="section admin">
        <div className="shell">
          <p className="admin__laedt">{t.laedt}</p>
        </div>
      </section>
    )
  }

  if (status && !status.eingerichtet) {
    return (
      <section className="section admin">
        <div className="shell admin__schmal">
          <h1>{t.adminbereich}</h1>
          <p className="admin__hinweis">{t.nochNichtEingerichtet}</p>
          <ul className="admin__liste">
            {!status.speicher && (
              <li>
                <strong>{t.speicherFehlt}</strong> {t.speicherFehltSatz}
              </li>
            )}
            {!status.passwort && (
              <li>
                <strong>{t.passwortFehlt}</strong> {t.passwortFehltSatz}
              </li>
            )}
            <li>{t.neuDeployen}</li>
          </ul>
          <button type="button" className="btn btn--ghost" onClick={onBack}>
            {t.zurueckZurSeite}
          </button>
        </div>
      </section>
    )
  }

  if (!status?.angemeldet) {
    return (
      <section className="section admin">
        <div className="shell admin__schmal">
          <h1>{t.adminbereich}</h1>
          <form className="admin__anmeldung" onSubmit={handleAnmelden}>
            <div className="field">
              <label className="field__label" htmlFor="admin-passwort">
                {t.passwort}
              </label>
              <input
                id="admin-passwort"
                className="input"
                type="password"
                autoComplete="current-password"
                value={passwort}
                onChange={(e) => setPasswort(e.target.value)}
              />
            </div>
            {fehler && <p className="form-status form-status--error">{fehler}</p>}
            <button type="submit" className="btn" disabled={sendet || passwort.length === 0}>
              {sendet ? t.wirdGeprueft : t.anmelden}
            </button>
          </form>
          <button type="button" className="btn btn--quiet" onClick={onBack}>
            {t.zurueckZurSeite}
          </button>
        </div>
      </section>
    )
  }

  const demo = status.demo === true

  /**
   * Ein Menuepunkt. Die Schritte im Ablauf gehen direkt an den Server;
   * "Beim Lieferanten bestellt" setzt Phase und Stempel zusammen, wie
   * frueher "bei Bora bestellt" - nur ohne Paket.
   */
  const aktion = async (b: Bestellung, a: MenueAktion) => {
    const nummer = b.referenz || b.id
    if (a.art === 'offerte') return setOffeneOfferte(b.id)
    if (a.art === 'quittung') return setOffeneQuittung(b.id)
    if (a.art === 'anfrageBlatt') return setBlatt({ ids: [b.id], art: 'anfrage', nummer })
    if (a.art === 'bestellBlatt') return setBlatt({ ids: [b.id], art: 'bestellung', nummer })
    if (a.art === 'schritt') {
      const tat = a.knopf.tat
      try {
        if (tat === 'boraBestellt') await handleAendern(b.id, { status: 'bora', bestellt: true })
        else if (typeof tat === 'object') await handleAendern(b.id, tat)
      } catch {
        // handleAendern zeigt den Fehler an und laedt neu.
      }
      return
    }
    setFenster({ id: b.id, art: a.art })
  }

  const offerte = offeneOfferte ? bestellungen.find((b) => b.id === offeneOfferte) : undefined
  if (offerte) {
    return (
      <section className="section">
        <div className="shell">
          <Offerte bestellung={offerte} onZurueck={() => setOffeneOfferte(null)} />
        </div>
      </section>
    )
  }

  const quittung = offeneQuittung ? bestellungen.find((b) => b.id === offeneQuittung) : undefined
  if (quittung) {
    return (
      <section className="section">
        <div className="shell">
          <Quittung bestellung={quittung} onZurueck={() => setOffeneQuittung(null)} />
        </div>
      </section>
    )
  }

  if (blatt) {
    // Bewusst ohne die Klasse "admin": Deren Ueberschriftenregel ist genauso
    // spezifisch wie die des Blatts und wird spaeter geladen – der Talon
    // bekaeme die Anzeigeschrift der Webseite.
    const drauf = bestellungen.filter((b) => blatt.ids.includes(b.id))
    return (
      <section className="section">
        <div className="shell">
          <Bestellauftrag bestellungen={drauf} art={blatt.art} nummer={blatt.nummer} onZurueck={() => setBlatt(null)} />
        </div>
      </section>
    )
  }

  const imFenster = fenster ? bestellungen.find((b) => b.id === fenster.id) : undefined
  const schliessen = () => setFenster(null)
  const fensterTitel: Record<Fenster['art'], string> = {
    kunde: t.aMenueKunde,
    netze: t.aMenueNetze,
    ablauf: t.aMenueAblauf,
    notiz: t.aMenueNotiz,
    absagen: t.knopfAbsagen,
    loeschen: t.datenLoeschen,
    bewertung: t.bewertungTitel,
  }

  return (
    <section className="section admin">
      <div className="shell">
        <AdminBereiche aktiv="auftraege" onWechsel={onWechsel} onAktualisieren={() => void laden()} />

        {fehler && <p className="form-status form-status--error">{fehler}</p>}

        {/*
          Der Balken der Testumgebung. Wer hier arbeitet, soll keinen Moment
          glauben, er sehe echte Bestellungen. Die Bedingung dafuer trifft
          allein der Server, siehe api/_demo.ts.
        */}
        {demo && (
          <div className="admin__demo">
            <div>
              <strong>{t.demoTitel}</strong>
              <p className="admin__detail">{t.demoSatz}</p>
            </div>
            <button
              type="button"
              className="btn btn--quiet"
              onClick={async () => {
                try {
                  await demoZuruecksetzen()
                  await laden()
                } catch (f) {
                  setFehler(f instanceof Error ? f.message : 'Die Beispieldaten liessen sich nicht zurücksetzen.')
                }
              }}
            >
              {t.demoZuruecksetzen}
            </button>
          </div>
        )}

        <AuftraegeListe bestellungen={bestellungen} onAktion={(b, a) => void aktion(b, a)} onErfassen={() => setErfassen(true)} />

        {!demo && (
          <p className="aliste__fuss">
            <button
              type="button"
              className="btn btn--quiet"
              onClick={async () => {
                await abmelden()
                setStatus((s) => (s ? { ...s, angemeldet: false } : s))
                setBestellungen([])
              }}
            >
              {t.aAbmelden}
            </button>
          </p>
        )}

        {erfassen && (
          <Dialog titel={t.aErfassenTitel} breit onSchliessen={() => setErfassen(false)}>
            <NeueBestellung
              montageProNetz={shopConfig.montageChf}
              onAbbrechen={() => setErfassen(false)}
              onFertig={async () => {
                setErfassen(false)
                await laden()
              }}
            />
          </Dialog>
        )}

        {fenster && imFenster && (
          <Dialog
            titel={imFenster.kunde.name}
            untertitel={`${fensterTitel[fenster.art]} · ${imFenster.referenz || imFenster.id} · ${formatChf(imFenster.summeChf)}`}
            breit={fenster.art === 'netze'}
            onSchliessen={schliessen}
          >
            <div className="admin adialog">
              {fenster.art === 'kunde' && <KundeDialog b={imFenster} onAendern={(a) => handleAendern(imFenster.id, a)} onFertig={schliessen} />}
              {fenster.art === 'netze' && (
                <NetzeDialog b={imFenster} onAendern={(a) => handleAendern(imFenster.id, a)} onFertig={schliessen}
                  montageProNetz={shopConfig.montageChf} />
              )}
              {fenster.art === 'ablauf' && <AblaufDialog b={imFenster} onAendern={(a) => handleAendern(imFenster.id, a)} onFertig={schliessen} />}
              {fenster.art === 'notiz' && <NotizDialog b={imFenster} onAendern={(a) => handleAendern(imFenster.id, a)} onFertig={schliessen} />}
              {fenster.art === 'absagen' && <AbsageDialog onAendern={(a) => handleAendern(imFenster.id, a)} onFertig={schliessen} />}
              {fenster.art === 'loeschen' && <LoeschDialog onLoeschen={() => void handleLoeschen(imFenster.id)} onFertig={schliessen} />}
              {fenster.art === 'bewertung' && <BewertungDialog b={imFenster} />}
            </div>
          </Dialog>
        )}
      </div>
    </section>
  )
}
