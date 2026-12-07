/**
 * Testlauf fuer die Finanzen ab 2027 (src/lib/finanzen.ts): Ufuk und Deniz
 * zu zweit, ohne Bora.
 *
 * Was hier nicht passieren darf:
 *
 *  - Mehr hinaus, als hereinkam. Die alte Rechnung schnitt einen Verlust
 *    bei null ab - dann bekam jemand Geld, das es nicht gab.
 *  - Ein Rappen geht verloren oder entsteht.
 *  - Wer vorgeleistet hat, bekommt es nicht zurueck.
 *  - Ein alter, schon zurueckbezahlter Posten wird beim Begleichen
 *    ueberschrieben.
 *  - Ein Verkaufspreis aendert sich.
 */
import assert from 'node:assert/strict'
import {
  abrechenbare, kostenBeglichen, kostenNachBegleichen, lieferantZeilen, reiterFuer, ueberweisung,
  zweierEntwurf, zweierZahlen, offeneAuslagen, STICHTAG_2026,
} from '../src/lib/finanzen.ts'

let bestanden = 0
const fehler = []
function pruefe(name, lauf) {
  try { lauf(); bestanden++; console.log(`ok    ${name}`) }
  catch (f) { fehler.push(`${name}: ${f.message}`); console.log(`FEHL  ${name}\n      ${f.message.split('\n')[0]}`) }
}

const netz = (breiteCm, hoeheCm, preisChf, menge = 1) => ({
  id: `p${breiteCm}x${hoeheCm}`, bezeichnung: 'Netz', detail: '', menge, preisChf, breiteCm, hoeheCm,
  netzart: 'normal', rahmendicke: '2.8',
})

function best(extra = {}) {
  const positionen = extra.positionen ?? [netz(100, 150, 150, 2)]
  const montageChf = extra.montageChf ?? 30
  return {
    id: 'b1', referenz: 'H-AAAA', art: 'bestellung', status: 'ausliefern',
    eingang: '2027-02-05T10:00:00.000Z', geaendert: '2027-02-05T10:00:00.000Z',
    kunde: { name: 'Muster', email: '', telefon: '', strasse: '', plz: '', ort: '', bemerkung: '' },
    montage: montageChf > 0, zahlung: 'uebergabe', zahlungswunsch: false,
    summeChf: positionen.reduce((s, p) => s + p.preisChf * p.menge, 0) + montageChf,
    ...extra,
    positionen, montageChf,
  }
}

const bezahlteKosten = (b, traeger = 'deniz') => kostenNachBegleichen(b, {
  netze: { betrag: 60, traeger, am: '2027-02-06', kommentar: '' },
  versand: { betrag: 27.4, traeger, am: '2027-02-06', kommentar: '' },
  einfuhr: { betrag: 6, traeger: 'ufuk', am: '2027-02-20', kommentar: 'Bescheid' },
}, '2027-02-06T10:00:00.000Z')

/* --- Reiter --------------------------------------------------------------- */

pruefe('vor der Zusage, laufend, abgerechnet - und Abgesagtes nirgends', () => {
  const leer = new Set()
  for (const status of ['neu', 'klaerung', 'offerte', 'zusage']) {
    assert.equal(reiterFuer(best({ status }), leer), 'vorZusage', status)
  }
  for (const status of ['bestellen', 'bora', 'ausliefern']) {
    assert.equal(reiterFuer(best({ status }), leer), 'laufend', status)
  }
  assert.equal(reiterFuer(best({ status: 'abgesagt' }), leer), null)
  assert.equal(reiterFuer(best({ ausserRechnung: true }), leer), null)
  assert.equal(reiterFuer(best(), new Set(['b1'])), 'abgerechnet')
})

pruefe('vor dem Stichtag abgeschlossen gilt als abgerechnet (Saison 2026 ist beglichen)', () => {
  const alt = best({ ausgeliefertAm: '2026-09-01T10:00:00.000Z', bezahltAm: '2026-09-02T10:00:00.000Z' })
  assert.equal(reiterFuer(alt, new Set()), 'abgerechnet')
  const neu = best({ ausgeliefertAm: STICHTAG_2026, bezahltAm: '2027-03-02T10:00:00.000Z' })
  assert.equal(reiterFuer(neu, new Set()), 'laufend')
  /* Ausgeliefert, aber nicht bezahlt: laeuft noch, auch aus 2026. */
  assert.equal(reiterFuer(best({ ausgeliefertAm: '2026-09-01T10:00:00.000Z' }), new Set()), 'laufend')
})

/* --- Kosten begleichen ---------------------------------------------------- */

pruefe('Schaetzung: Netze und Versand in Euro, Einfuhr in Franken', () => {
  const z = lieferantZeilen(best())
  assert.deepEqual(z.map((x) => x.art), ['netze', 'versand', 'einfuhr'])
  /* 2 Netze à 1.5 m² zu 21 EUR (STAND_2026) */
  assert.equal(z[0].schaetzungEur, 63)
  assert.ok(z[1].schaetzungEur > 0)
  assert.equal(z[2].schaetzungEur, undefined)
  assert.ok(z.every((x) => x.posten === undefined))
})

pruefe('begleichen schreibt die drei Posten mit Euro-Beleg, Kommentar und Traeger', () => {
  const b = best()
  const k = bezahlteKosten(b)
  assert.equal(k.length, 3)
  const netze = k.find((x) => x.id === 'lf-netze')
  assert.equal(netze.art, 'herstellung')
  assert.equal(netze.betragEur, 60)
  assert.equal(netze.betragChf, 57) /* 60 EUR x 0.95 */
  const einfuhr = k.find((x) => x.id === 'lf-einfuhr')
  assert.equal(einfuhr.betragChf, 6)
  assert.equal(einfuhr.betragEur, undefined)
  assert.equal(einfuhr.traeger, 'ufuk')
  assert.equal(einfuhr.kommentar, 'Bescheid')
  assert.equal(kostenBeglichen({ ...b, kosten: k }), true)
  assert.equal(kostenBeglichen(b), false)
})

pruefe('begleichen laesst fremde und schon zurueckbezahlte Posten stehen', () => {
  const alt = { id: 'k1', art: 'weiteres', bezeichnung: 'Alt', betragChf: 5, traeger: 'bora', erfasstAm: 'x' }
  const bezahlt = { id: 'lf-netze', art: 'herstellung', betragChf: 40, traeger: 'ufuk', bezahlt: true, erfasstAm: 'x' }
  const b = best({ kosten: [alt, bezahlt] })
  const k = bezahlteKosten(b)
  assert.deepEqual(k.find((x) => x.id === 'k1'), alt)
  assert.deepEqual(k.find((x) => x.id === 'lf-netze'), bezahlt)
})

pruefe('leerer Betrag nimmt einen offenen Posten wieder weg', () => {
  const b = best({ kosten: bezahlteKosten(best()) })
  const k = kostenNachBegleichen(b, { versand: { betrag: null, traeger: 'deniz', am: '', kommentar: '' } })
  assert.equal(k.some((x) => x.id === 'lf-versand'), false)
  assert.equal(k.length, 2)
})

/* --- Abrechnen ------------------------------------------------------------ */

pruefe('abrechenbar: laufend und in keiner Abrechnung; Hinweise stimmen', () => {
  const fertig = best({ id: 'f', ausgeliefertAm: '2027-03-01', bezahltAm: '2027-03-01', kosten: bezahlteKosten(best()) })
  const unterwegs = best({ id: 'u', status: 'bora' })
  const drin = best({ id: 'd' })
  const entwurf = { id: 'a', nummer: 'A', erstelltAm: '', auftraege: [{ bestellungId: 'd' }], posten: [] }
  const liste = abrechenbare([fertig, unterwegs, drin, best({ id: 'v', status: 'offerte' })], [entwurf])
  assert.deepEqual(liste.map((x) => x.bestellung.id), ['f', 'u'])
  assert.equal(liste[0].kostenBeglichen, true)
  assert.equal(liste[0].nichtAusgeliefert, false)
  assert.equal(liste[1].nichtAusgeliefert, true)
  assert.equal(liste[1].nichtBezahlt, true)
  assert.equal(liste[1].kostenBeglichen, false)
})

pruefe('zuerst zurueck, dann halbe-halbe - und alles geht auf', () => {
  const b = best({ kosten: bezahlteKosten(best()) }) /* 300 Netze + 30 Montage = 330 */
  const auslagen = [{ id: 'x1', am: '', bezeichnung: 'Werbung', kategorie: 'marketing', betragChf: 40, traeger: 'ufuk', erfasstAm: '' }]
  const e = zweierEntwurf([b], auslagen, 'deniz')
  const z = zweierZahlen(e.auftraege, e.posten, 'deniz')
  /* Kosten: 57 + 26.03 + 6 + 40 */
  assert.equal(z.erloesChf, 330)
  assert.equal(z.rueckzahlung.deniz, 83.03)
  assert.equal(z.rueckzahlung.ufuk, 46)
  assert.equal(z.verteilbarChf, 200.97)
  assert.equal(z.anteile.ufuk + z.anteile.deniz, 200.97)
  assert.equal(z.anteile.ufuk, 100.48)
  assert.equal(z.anteile.deniz, 100.49) /* der halbe Rappen bleibt beim Einkassierer */
  assert.equal(Math.round((z.summe.ufuk + z.summe.deniz) * 100) / 100, 330)
  assert.equal(z.summe.bora, 0)
  const u = ueberweisung({ summe: z.summe, einkassiertVon: 'deniz' })
  assert.deepEqual(u, { von: 'deniz', an: 'ufuk', betragChf: 146.48 })
})

pruefe('ein Verlust wird geteilt, nicht abgeschnitten', () => {
  const b = best({ positionen: [netz(100, 150, 20, 1)], montageChf: 0, kosten: bezahlteKosten(best()) })
  const e = zweierEntwurf([b], [], 'ufuk')
  const z = zweierZahlen(e.auftraege, e.posten, 'ufuk')
  assert.ok(z.verteilbarChf < 0)
  assert.equal(Math.round((z.summe.ufuk + z.summe.deniz) * 100) / 100, z.erloesChf)
  assert.equal(Math.round((z.anteile.ufuk + z.anteile.deniz) * 100) / 100, z.verteilbarChf)
})

pruefe('Ueberweisung dreht sich, wenn dem anderen weniger als nichts zusteht', () => {
  const u = ueberweisung({ summe: { bora: 0, ufuk: 50, deniz: -10 }, einkassiertVon: 'ufuk' })
  assert.deepEqual(u, { von: 'deniz', an: 'ufuk', betragChf: 10 })
  assert.equal(ueberweisung({ summe: { bora: 0, ufuk: 0, deniz: 30 }, einkassiertVon: 'deniz' }), null)
})

pruefe('Verkaufspreis bleibt, was am Auftrag steht', () => {
  const b = best()
  const e = zweierEntwurf([b], [], 'deniz')
  assert.equal(e.auftraege[0].erloesChf, b.summeChf)
})

pruefe('offene Betriebsausgaben: ohne abgerechnete und ohne bezahlte', () => {
  const a = (id, extra = {}) => ({ id, am: '', bezeichnung: id, kategorie: 'material', betragChf: 1, traeger: 'deniz', erfasstAm: '', ...extra })
  const abr = [{ id: 'r', nummer: 'A', erstelltAm: '', erledigtAm: 'x', auftraege: [], posten: [{ auslageId: 'a2', postenId: 'a2', art: 'auslage', betragChf: 1, traeger: 'deniz' }] }]
  assert.deepEqual(offeneAuslagen([a('a1'), a('a2'), a('a3', { bezahlt: true })], abr).map((x) => x.id), ['a1'])
})

console.log(`\n${bestanden}/${bestanden + fehler.length} bestanden`)
if (fehler.length > 0) process.exit(1)
