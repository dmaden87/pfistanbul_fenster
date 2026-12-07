import { useSprache } from './sprache'
import './AdminBereiche.css'
import './kompakt.css'

/**
 * Die drei Bereiche des Admins: Aufträge, Finanzen, Einstellungen.
 *
 * EINE LEISTE, DIE UEBERALL GLEICH STEHT. Vorher fuehrte ein Knopf
 * "Zahlen" von den Auftraegen weg und ein "Zurueck" wieder hin; ein dritter
 * Bereich haette einen dritten Weg gebraucht. So ist jeder Bereich von jedem
 * aus einen Tipp entfernt.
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
  )
}
