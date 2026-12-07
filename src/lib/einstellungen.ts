import { useSyncExternalStore } from 'react'
import type { Kostensaetze } from '../types'
import { abonnieren, alleFassungen, fassungenSetzen } from './kostensaetze'

/**
 * Laedt die Kostensaetze vom Server und haelt sie in src/lib/kostensaetze.ts.
 *
 * EINMAL JE SEITENAUFRUF. Wer rechnet, wartet nicht darauf: Bis die Antwort
 * da ist, gilt der eingebaute Stand, und danach wird neu gezeichnet. Geht der
 * Abruf schief, bleibt es beim eingebauten Stand - ein Preisrechner, der
 * wegen eines Netzfehlers gar nichts zeigt, hilft der Kundschaft weniger
 * als einer mit den Zahlen von gestern.
 */

const PFAD = '/api/einstellungen'
let unterwegs: Promise<void> | null = null

export function kostensaetzeLaden(neu = false): Promise<void> {
  if (unterwegs && !neu) return unterwegs
  unterwegs = fetch(PFAD, { credentials: 'same-origin', cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : { fassungen: [] }))
    .then((d: { fassungen?: unknown[] }) => fassungenSetzen(Array.isArray(d.fassungen) ? d.fassungen : []))
    .catch(() => { /* eingebauter Stand bleibt */ })
  return unterwegs
}

/** Speichert eine neue Fassung; danach gilt sie sofort, auch in diesem Fenster. */
export async function kostensaetzeSpeichern(f: Omit<Kostensaetze, 'gueltigAb' | 'alt'>): Promise<void> {
  const r = await fetch(PFAD, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(f),
  })
  const d = await r.json().catch(() => null)
  if (!r.ok) throw new Error(d && typeof d.error === 'string' ? d.error : `Der Server antwortete mit Status ${r.status}.`)
  await kostensaetzeLaden(true)
}

/** Zeichnet neu, sobald andere Saetze gelten. Gibt die Fassungen zurueck. */
export function useKostensaetze(): readonly Kostensaetze[] {
  return useSyncExternalStore(abonnieren, alleFassungen, alleFassungen)
}
