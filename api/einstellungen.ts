import type { VercelRequest, VercelResponse } from '@vercel/node'
import { hGetAll, hSet, SpeicherFehlt, TABELLE_EINSTELLUNGEN, TABELLE_EINSTELLUNGEN_DEMO } from './_speicher.js'
import { demoModus } from './_demo.js'
import { angemeldet } from './_sitzung.js'

/**
 * Die Kostensaetze aus dem Bereich "Einstellungen" des Admins.
 *
 * JEDE SPEICHERUNG IST EINE NEUE FASSUNG, nie eine Aenderung der alten.
 * Abgewickelte Auftraege rechnen mit der Fassung, die damals galt
 * (src/lib/pl.ts, fassungFuer); wer eine alte Fassung ueberschriebe, schriebe
 * die Kosten abgeschlossener Auftraege um.
 *
 * LESEN DARF JEDER, und das mit Absicht: Der Preisrechner auf der Startseite
 * rechnet den Richtpreis aus diesen Saetzen, im Browser der Kundschaft. Was
 * er braucht, steht ohnehin in seinem Ergebnis. Ohne Anmeldung gibt es nur
 * die aktuelle Fassung, mit Anmeldung alle - die alten braucht nur die
 * Buchhaltung.
 *
 * Die Pruefung steht hier und in src/lib/kostensaetze.ts doppelt, wie bei den
 * anderen Funktionen unter api/: Der Server soll nicht davon abhaengen, was
 * die Oberflaeche schickt.
 */

const TABELLE = demoModus ? TABELLE_EINSTELLUNGEN_DEMO : TABELLE_EINSTELLUNGEN

const SATZ_SCHLUESSEL = ['1.8|normal', '1.8|engmaschig', '2.8|normal', '2.8|engmaschig'] as const

interface Fassung {
  gueltigAb: string
  proM2Eur: Record<(typeof SATZ_SCHLUESSEL)[number], number>
  eurChf: number
  versandProNetzEur: number
  steuerProNetzChf: number
  dritteProNetzEur: number
}

/** Eine Zahl >= 0 mit zwei Stellen, sonst null. Komma wie Punkt. */
function betrag(wert: unknown): number | null {
  const n = typeof wert === 'string' ? Number(wert.trim().replace(',', '.')) : wert
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > 100000) return null
  return Math.round(n * 100) / 100
}

function ausKoerper(k: Record<string, unknown>, gueltigAb: string): Fassung | string {
  const m2 = (k.proM2Eur ?? {}) as Record<string, unknown>
  const proM2Eur = {} as Fassung['proM2Eur']
  for (const s of SATZ_SCHLUESSEL) {
    const n = betrag(m2[s])
    if (!n) return `Der Satz für ${s.replace('|', ' cm, ')} fehlt oder ist null.`
    proM2Eur[s] = n
  }
  const eurChf = betrag(k.eurChf)
  if (!eurChf) return 'Der Kurs fehlt.'
  if (eurChf < 0.5 || eurChf > 2) return 'Der Kurs sieht nicht nach Euro zu Franken aus.'
  const versandProNetzEur = betrag(k.versandProNetzEur)
  if (versandProNetzEur === null) return 'Der Versand je Netz fehlt.'
  const steuerProNetzChf = betrag(k.steuerProNetzChf)
  if (steuerProNetzChf === null) return 'Die Steuer je Netz fehlt.'
  const dritteProNetzEur = betrag(k.dritteProNetzEur ?? 0)
  if (dritteProNetzEur === null) return 'Die Beteiligung für Dritte ist keine Zahl.'
  return { gueltigAb, proM2Eur, eurChf, versandProNetzEur, steuerProNetzChf, dritteProNetzEur }
}

async function alle(): Promise<Fassung[]> {
  const roh = await hGetAll(TABELLE)
  const liste: Fassung[] = []
  for (const wert of Object.values(roh)) {
    try { liste.push(JSON.parse(wert) as Fassung) }
    catch { /* Eine kaputte Zeile darf die anderen nicht verhindern. */ }
  }
  return liste.sort((a, b) => (a.gueltigAb < b.gueltigAb ? -1 : a.gueltigAb > b.gueltigAb ? 1 : 0))
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const drin = demoModus || angemeldet(req.headers.cookie, req.headers.authorization)

    if (req.method === 'GET') {
      const liste = await alle()
      /* Nicht im Browser-Zwischenspeicher halten: Nach dem Speichern soll die Seite sofort rechnen. */
      res.setHeader('Cache-Control', 'no-store')
      return res.status(200).json({ fassungen: drin ? liste : liste.slice(-1) })
    }

    if (req.method === 'POST') {
      if (!drin) return res.status(401).json({ error: 'Nicht angemeldet.' })
      const koerper = (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body) ?? {}
      const fassung = ausKoerper(koerper as Record<string, unknown>, new Date().toISOString())
      if (typeof fassung === 'string') return res.status(400).json({ error: fassung })
      await hSet(TABELLE, fassung.gueltigAb, JSON.stringify(fassung))
      return res.status(201).json({ ok: true, fassung })
    }

    res.setHeader('Allow', 'GET, POST')
    return res.status(405).json({ error: 'Methode nicht erlaubt.' })
  } catch (fehler) {
    if (fehler instanceof SpeicherFehlt) return res.status(503).json({ error: fehler.message })
    console.error('einstellungen', fehler)
    return res.status(500).json({ error: 'Die Einstellungen konnten nicht verarbeitet werden.' })
  }
}
