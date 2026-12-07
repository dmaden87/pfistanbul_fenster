import { SprachSchalter } from './SprachSchalter'
import { useSprache } from './sprache'
import './AdminBereiche.css'
import './kompakt.css'

/**
 * Die Kopfzeile des Admins: Marke, die drei Bereiche, die Sprache.
 *
 * EINE LEISTE, DIE UEBERALL GLEICH STEHT. Vorher fuehrte ein Knopf
 * "Zahlen" von den Auftraegen weg und ein "Zurueck" wieder hin, und jeder
 * Bereich hatte seinen eigenen Sprachschalter an einer anderen Stelle. So
 * nach Deniz' Skizze vom Dezember 2026: links die Marke, in der Mitte die
 * Bereiche, rechts DE/TR - von jedem Bereich aus ist jeder einen Tipp weit.
 *
 * Die Marke fuehrt auf die oeffentliche Webseite, wie man es von Kopfzeilen
 * kennt; als echter Link, damit sie sich auch in einem neuen Tab oeffnen
 * laesst. "Aktualisieren" steht hier statt in jedem Bereich anders, weil
 * Daten auch von aussen kommen (Ufuk am Handy, Stripe), ohne dass die
 * offene Seite davon erfaehrt.
 */
export type AdminBereich = 'auftraege' | 'finanzen' | 'einstellungen'

interface Props {
  aktiv: AdminBereich
  onWechsel: (bereich: AdminBereich) => void
  /** Laedt die Daten des Bereichs neu. Fehlt es, gibt es keinen Knopf. */
  onAktualisieren?: () => void
}

export function AdminBereiche({ aktiv, onWechsel, onAktualisieren }: Props) {
  const { t } = useSprache()
  const bereiche: { id: AdminBereich; text: string }[] = [
    { id: 'auftraege', text: t.bereichAuftraege },
    { id: 'finanzen', text: t.bereichFinanzen },
    { id: 'einstellungen', text: t.bereichEinstellungen },
  ]
  return (
    <header className="admin-kopfleiste">
      <a className="admin-kopfleiste__marke" href="/" title={t.zurueckZurSeite}>
        <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
          <rect width="32" height="32" rx="8" fill="currentColor" />
          <g stroke="var(--brand-mark-line)" strokeWidth="1.5" strokeLinecap="round" opacity="0.95">
            <path d="M7 10h18M7 16h18M7 22h18" />
            <path d="M11 7v18M16 7v18M21 7v18" />
          </g>
        </svg>
        <span className="admin-kopfleiste__name">
          <strong>Pfistanbul</strong>
          <span>Fenster</span>
        </span>
      </a>
      <nav className="admin-bereiche" aria-label={t.bereiche}>
        {bereiche.map((b) => (
          <button
            key={b.id}
            type="button"
            className={`admin-bereiche__knopf${b.id === aktiv ? ' admin-bereiche__knopf--aktiv' : ''}`}
            aria-current={b.id === aktiv ? 'page' : undefined}
            onClick={() => b.id !== aktiv && onWechsel(b.id)}
          >
            {b.text}
          </button>
        ))}
      </nav>
      <div className="admin-kopfleiste__rechts">
        {onAktualisieren && (
          <button type="button" className="admin-kopfleiste__aktualisieren" onClick={onAktualisieren}>
            {t.aktualisieren}
          </button>
        )}
        <SprachSchalter />
      </div>
    </header>
  )
}
