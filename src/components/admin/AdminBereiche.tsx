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
 */
export type AdminBereich = 'auftraege' | 'finanzen' | 'einstellungen'

interface Props {
  aktiv: AdminBereich
  onWechsel: (bereich: AdminBereich) => void
}

export function AdminBereiche({ aktiv, onWechsel }: Props) {
  const { t } = useSprache()
  const bereiche: { id: AdminBereich; text: string }[] = [
    { id: 'auftraege', text: t.bereichAuftraege },
    { id: 'finanzen', text: t.bereichFinanzen },
    { id: 'einstellungen', text: t.bereichEinstellungen },
  ]
  return (
    <header className="admin-kopfleiste">
      <span className="admin-kopfleiste__marke">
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
      </span>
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
      <SprachSchalter />
    </header>
  )
}
