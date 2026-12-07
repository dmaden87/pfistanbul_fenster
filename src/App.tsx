import { useCallback, useEffect, useRef, useState } from 'react'
import { Header } from './components/layout/Header'
import { Footer } from './components/layout/Footer'
import { CartDrawer } from './components/shop/CartDrawer'
import { OrderForm } from './components/forms/OrderForm'
import { PaymentResult } from './components/forms/PaymentResult'
import { Hero } from './components/sections/Hero'
import { TrustBar } from './components/sections/TrustBar'
import { Benefits } from './components/sections/Benefits'
import { TwoPaths } from './components/sections/TwoPaths'
import { Construction } from './components/sections/Construction'
import { HowItWorks } from './components/sections/HowItWorks'
import { Measuring } from './components/sections/Measuring'
import { Story } from './components/sections/Story'
import { PaymentHelp } from './components/sections/PaymentHelp'
import { Promises } from './components/sections/Promises'
import { CustomRequest } from './components/sections/CustomRequest'
import { Faq } from './components/sections/Faq'
import { ClosingCta } from './components/sections/ClosingCta'
import { LegalPage } from './components/sections/LegalPage'
import { AdminPage } from './components/admin/AdminPage'
import { ZahlenPage } from './components/zahlen/ZahlenPage'
import { EinstellungenPage } from './components/einstellungen/EinstellungenPage'
import type { AdminBereich } from './components/admin/AdminBereiche'
import { Siedlungen } from './components/sections/Siedlungen'
import { Analytics } from '@vercel/analytics/react'
import { ADMIN_PFAD, EINSTELLUNGEN_PFAD, ZAHLEN_PFAD, istAdminPfad, offerteGeheimAusPfad, pfadFuerSeite, seiteAusPfad, setzeKopfdaten } from './lib/adresse'
import { OffertePage } from './components/offerte/OffertePage'
import type { LegalKey } from './data/site'
import { useCart } from './hooks/useCart'
import { kostensaetzeLaden, useKostensaetze } from './lib/einstellungen'
import './App.css'

type View =
  | { name: 'shop' }
  | { name: 'siedlungen' }
  | { name: 'checkout' }
  | { name: 'admin' }
  | { name: 'zahlen' }
  | { name: 'einstellungen' }
  | { name: 'offerte'; geheim: string }
  | { name: 'legal'; page: LegalKey }
  | { name: 'zahlung'; status: 'ok' | 'abbruch'; reference: string }

/**
 * Stripe schickt die Kundschaft mit ?zahlung=ok bzw. ?zahlung=abbruch zurück.
 * Wir lesen das einmal beim Start und räumen die Adresszeile gleich wieder auf,
 * damit ein Neuladen nicht nochmals dieselbe Meldung zeigt.
 */
/**
 * Welche Ansicht zur Adresse in der Adresszeile gehoert. Alles, was keine
 * Rechtsseite ist, laeuft unter "/" - siehe lib/adresse.ts.
 */
function ansichtAusAdresse(): View {
  const pfad = window.location.pathname
  if (istAdminPfad(pfad)) {
    if (pfad.startsWith(ZAHLEN_PFAD)) return { name: 'zahlen' }
    if (pfad.startsWith(EINSTELLUNGEN_PFAD)) return { name: 'einstellungen' }
    return { name: 'admin' }
  }
  const geheim = offerteGeheimAusPfad(pfad)
  if (geheim) return { name: 'offerte', geheim }
  const seite = seiteAusPfad(window.location.pathname)
  if (!seite) return { name: 'shop' }
  return seite === 'siedlungen' ? { name: 'siedlungen' } : { name: 'legal', page: seite }
}

/** Die Adresse zu einer Ansicht. */
function adresseFuer(ansicht: View): string {
  if (ansicht.name === 'legal') return pfadFuerSeite(ansicht.page)
  if (ansicht.name === 'siedlungen') return pfadFuerSeite('siedlungen')
  if (ansicht.name === 'admin') return ADMIN_PFAD
  if (ansicht.name === 'zahlen') return ZAHLEN_PFAD
  if (ansicht.name === 'einstellungen') return EINSTELLUNGEN_PFAD
  if (ansicht.name === 'offerte') return `/offerte/${ansicht.geheim}`
  return '/'
}

function readPaymentReturn(): View | null {
  const params = new URLSearchParams(window.location.search)
  const status = params.get('zahlung')
  if (status !== 'ok' && status !== 'abbruch') return null

  const reference = params.get('ref') ?? ''
  window.history.replaceState({}, '', window.location.pathname)
  return { name: 'zahlung', status, reference }
}

export default function App() {
  const cart = useCart()
  /*
   * Die Kostensaetze aus dem Admin. Der Preisrechner zeigt zuerst den
   * eingebauten Stand und rechnet neu, sobald sie da sind.
   */
  useKostensaetze()
  useEffect(() => { void kostensaetzeLaden() }, [])
  const [cartOpen, setCartOpen] = useState(false)
  const [view, setView] = useState<View>(() => readPaymentReturn() ?? ansichtAusAdresse())
  const [pendingAnchor, setPendingAnchor] = useState<string | null>(null)

  useEffect(() => {
    if (view.name !== 'shop') window.scrollTo({ top: 0, behavior: 'auto' })
  }, [view])

  // Fenstertitel und Kopfangaben der Ansicht nachfuehren. Sichtbar wird das
  // im Browsertab - und beim Vorabrendern wird genau dieser Zustand zur
  // ausgelieferten Datei.
  useEffect(() => {
    setzeKopfdaten(adresseFuer(view))
  }, [view])

  // Der Zurueck-Knopf des Browsers soll tun, was er ueberall tut.
  useEffect(() => {
    const zurueck = () => setView(ansichtAusAdresse())
    window.addEventListener('popstate', zurueck)
    return () => window.removeEventListener('popstate', zurueck)
  }, [])

  // Nach erfolgreicher Zahlung ist der Warenkorb erledigt.
  const cartCleared = useRef(false)
  useEffect(() => {
    if (view.name === 'zahlung' && view.status === 'ok' && !cartCleared.current) {
      cartCleared.current = true
      cart.clear()
    }
  }, [view, cart])

  // Der Sprung zu einem Abschnitt wartet, bis die Startseite wieder gerendert
  // ist - sonst geht der Klick aus der Bestell- oder Rechtsseite ins Leere.
  useEffect(() => {
    if (view.name !== 'shop' || !pendingAnchor) return
    const target = document.getElementById(pendingAnchor)
    setPendingAnchor(null)
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [view, pendingAnchor])

  /**
   * Ansicht wechseln und die Adresszeile mitnehmen. Ein Eintrag kommt nur
   * dazu, wenn sich die Adresse wirklich aendert - sonst brauchte der
   * Zurueck-Knopf mehrere Klicks fuer einen sichtbaren Schritt.
   */
  const gehe = useCallback((ziel: View) => {
    const pfad = adresseFuer(ziel)
    if (window.location.pathname !== pfad) window.history.pushState({}, '', pfad)
    setView(ziel)
  }, [])

  const goToShop = useCallback(() => gehe({ name: 'shop' }), [gehe])

  const goToCheckout = useCallback(() => {
    setCartOpen(false)
    gehe({ name: 'checkout' })
  }, [gehe])

  const goToAnchor = useCallback(
    (anchor: string) => {
      setCartOpen(false)
      gehe({ name: 'shop' })
      setPendingAnchor(anchor)
    },
    [gehe],
  )

  const goToLegal = useCallback((page: LegalKey) => gehe({ name: 'legal', page }), [gehe])

  const goToSiedlungen = useCallback(() => gehe({ name: 'siedlungen' }), [gehe])

  /*
   * Der Adminbereich steht fuer sich - ohne Kopf, Fuss und Warenkorb der
   * Verkaufsseite. In der Android-App (public/admin.webmanifest) waere das
   * Menue des Shops nur im Weg, und ein Tipp darauf fuehrte aus der App
   * hinaus.
   */
  /*
   * Die Offerte unter ihrem Link: ein Brief, keine Seite des Shops – ohne
   * Kopf, Menue und Warenkorb, damit sie sich ausdrucken laesst wie im
   * Adminbereich.
   */
  if (view.name === 'offerte') return <OffertePage geheim={view.geheim} />

  if (view.name === 'admin' || view.name === 'zahlen' || view.name === 'einstellungen') {
    /* Die drei Bereiche des Admins: Aufträge, Finanzen, Einstellungen. */
    const wechsel = (b: AdminBereich) =>
      gehe({ name: b === 'auftraege' ? 'admin' : b === 'finanzen' ? 'zahlen' : 'einstellungen' })
    return (
      <main id="main">
        {view.name === 'admin' && <AdminPage onBack={goToShop} onWechsel={wechsel} />}
        {view.name === 'zahlen' && <ZahlenPage onBack={goToShop} onWechsel={wechsel} />}
        {view.name === 'einstellungen' && <EinstellungenPage onWechsel={wechsel} />}
      </main>
    )
  }

  return (
    <>
      <a className="skip-link" href="#main">
        Zum Inhalt springen
      </a>

      <Header
        cartCount={cart.totals.netCount}
        onOpenCart={() => setCartOpen(true)}
        onNavigateHome={goToShop}
        onNavigate={goToAnchor}
        onSiedlungenClick={goToSiedlungen}
      />

      <main id="main">
        {view.name === 'shop' && (
          <>
            {/*
              Die Reihenfolge folgt dem, was die Leute wirklich suchen: Sondermass
              zuerst. Das Siedlungsangebot steht weiter hinten als Band und fuehrt
              auf seine eigene Seite - es ist der Sonderfall geworden, nicht der
              Normalfall.
            */}
            <Hero onRequestClick={() => goToAnchor('anfrage')} onSiedlungenClick={goToSiedlungen} />
            <TrustBar />
            {/*
              PREIS VOR BEGRUENDUNG. Vorher stand Benefits dazwischen, und das
              waren auf dem Handy 3,2 Bildschirme Argument, bevor eine Zahl
              kam - bei ueber 80 Prozent Handy-Besuchern. Wer wissen will, ob
              er sich das leisten kann, soll nicht erst lesen muessen, warum
              es guenstig ist.
            */}
            <CustomRequest onSiedlungenClick={goToSiedlungen} />
            <Benefits />
            <Construction />
            <Measuring />
            <HowItWorks />
            <TwoPaths onCustomClick={() => goToAnchor('anfrage')} onSiedlungenClick={goToSiedlungen} />
            <Story />
            <Promises />
            <PaymentHelp />
            <Faq />
            <ClosingCta onRequestClick={() => goToAnchor('anfrage')} onSiedlungenClick={goToSiedlungen} />
          </>
        )}

        {view.name === 'checkout' && (
          <section className="section">
            <div className="shell">
              <div className="section__intro">
                <span className="section__eyebrow">Bestellung abschliessen</span>
                <h1>Fast geschafft.</h1>
                <p className="section__lead">
                  Prüfen Sie Ihre Positionen und sagen Sie uns, wohin geliefert werden soll. Bezahlt wird erst bei der
                  Übergabe.
                </p>
              </div>
              <OrderForm cart={cart} onBackToShop={goToShop} onOpenCart={() => setCartOpen(true)} />
            </div>
          </section>
        )}

        {view.name === 'zahlung' && (
          <section className="section">
            <div className="shell">
              <PaymentResult
                status={view.status}
                reference={view.reference}
                onBackToShop={goToShop}
                onBackToCheckout={() => gehe({ name: 'checkout' })}
              />
            </div>
          </section>
        )}

        {view.name === 'legal' && <LegalPage page={view.page} onBack={goToShop} />}

        {view.name === 'siedlungen' && (
          <Siedlungen
            cart={cart}
            onOpenCart={() => setCartOpen(true)}
            onSondermassClick={() => goToAnchor('anfrage')}
          />
        )}
      </main>

      <Footer
        onOpenLegal={goToLegal}
        onNavigate={goToAnchor}
        onOpenAdmin={() => gehe({ name: 'admin' })}
        onSiedlungenClick={goToSiedlungen}
      />

      <CartDrawer cart={cart} open={cartOpen} onClose={() => setCartOpen(false)} onCheckout={goToCheckout} />

      {/*
        Vercel Analytics: zaehlt Besuche und Seitenaufrufe, setzt keine Cookies
        und legt kein geraeteuebergreifendes Profil an. Die IP-Adresse wird von
        Vercel nur zur Herkunftsbestimmung verwendet und nicht gespeichert.
        Trotzdem ist es eine Bearbeitung durch einen Dritten in den USA und
        gehoert deshalb in die Datenschutzerklaerung.
      */}
      <Analytics />
    </>
  )
}
