import { useEffect, useRef, type ReactNode } from 'react'

/**
 * Ein Fenster ueber der Seite. Auf dem Handy nimmt es den ganzen Bildschirm.
 *
 * Kein <dialog>-Element: Dessen showModal() schaltet die Seite darunter fuer
 * Bildschirmleser ab, das ist gut - aber die Karte darin (BestellKarte)
 * oeffnet ihrerseits Auswahllisten und Druckansichten, und die vertragen
 * sich mit dem obersten Stapel des Browsers nicht ueberall. Ein schlichtes
 * Overlay mit Escape und Klick daneben tut hier dasselbe.
 */
interface Props {
  titel: string
  untertitel?: string
  breit?: boolean
  onSchliessen: () => void
  children: ReactNode
}

export function Dialog({ titel, untertitel, breit, onSchliessen, children }: Props) {
  const fenster = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const taste = (e: KeyboardEvent) => { if (e.key === 'Escape') onSchliessen() }
    document.addEventListener('keydown', taste)
    /* Die Seite darunter soll nicht mitscrollen. */
    const vorher = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    fenster.current?.focus()
    return () => {
      document.removeEventListener('keydown', taste)
      document.body.style.overflow = vorher
    }
  }, [onSchliessen])

  return (
    <div className="fdialog" onMouseDown={(e) => { if (e.target === e.currentTarget) onSchliessen() }}>
      <div
        ref={fenster}
        className={`fdialog__fenster${breit ? ' fdialog__fenster--breit' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={titel}
        tabIndex={-1}
      >
        <div className="fdialog__kopf">
          <div>
            <h2>{titel}</h2>
            {untertitel && <p className="fdialog__unter">{untertitel}</p>}
          </div>
          <button type="button" className="fdialog__zu" aria-label="Schliessen" onClick={onSchliessen}>×</button>
        </div>
        {children}
      </div>
    </div>
  )
}
