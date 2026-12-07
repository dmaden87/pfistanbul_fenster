/**
 * Testlauf fuer die Einstellungen: api/einstellungen.ts und die Rechnung,
 * die daraus Kosten und Richtpreise macht (src/lib/kostensaetze.ts).
 *
 * Was hier nicht passieren darf:
 *
 *  - Ohne Anmeldung etwas speichern. Die Saetze bewegen die Preise auf der
 *    Startseite.
 *  - Ein Auftrag, der schon ausgeliefert und bezahlt ist, wechselt seine
 *    Kosten, weil jemand neue Saetze speichert. Deniz' Regel: Neue Werte
 *    gelten nur fuer, was noch nicht abgewickelt ist.
 *  - Ein Verkaufspreis aendert sich. Den beruehrt keine Einstellung.
 *  - Solange nichts gespeichert ist, rechnet irgendetwas anders als vorher.
 *
 * Der Speicher ist eine Attrappe im Arbeitsspeicher, wie in
 * bau/auslagen-test.mjs.
 */
import assert from 'node:assert/strict'

const tabellen = new Map()
function befehlAusfuehren(teile) {
  const [befehl, schluessel, ...rest] = teile
  const tabelle = tabellen.get(schluessel) ?? new Map()
  tabellen.set(schluessel, tabelle)
  switch (befehl) {
    case 'HSET': tabelle.set(rest[0], rest[1]); return 1
    case 'HGET': return tabelle.get(rest[0]) ?? null
    case 'HGETALL': {
      const flach = []
      for (const [feld, wert] of tabelle) flach.push(feld, wert)
      return flach
    }
    default: throw new Error(`Unbekannter Befehl in der Attrappe: ${befehl}`)
  }
}
globalThis.fetch = async (_url, optionen) =>
  new Response(JSON.stringify({ result: befehlAusfuehren(JSON.parse(optionen.body)) }), {
    status: 200, headers: { 'Content-Type': 'application/json' },
  })

const { default: handler } = await import('../api/einstellungen.ts')
const { anmeldeCookie } = await import('../api/_sitzung.ts')
const ks = await import('../src/lib/kostensaetze.ts')
const { herstellungChf } = await import('../src/lib/kosten.ts')
const { estimateNetChf, selbstkostenChf } = await import('../src/lib/estimate.ts')
const { kostenPosten, zahlenFuer } = await import('../src/lib/pl.ts')
const { STAND_2026 } = await import('../src/data/kostenConfig.ts')

const COOKIE = anmeldeCookie().split(';')[0]

function antwortAttrappe() {
  const antwort = { code: 0, daten: null, koepfe: {} }
  antwort.status = (code) => { antwort.code = code; return antwort }
  antwort.json = (daten) => { antwort.daten = daten; return antwort }
  antwort.setHeader = (name, wert) => { antwort.koepfe[name] = wert; return antwort }
  return antwort
}
async function ruf({ method = 'GET', body, cookie = COOKIE }) {
  const antwort = antwortAttrappe()
  await handler({ method, query: {}, body, headers: { cookie } }, antwort)
  return antwort
}

let bestanden = 0
const fehler = []
async function pruefe(name, lauf) {
  try { await lauf(); bestanden++; console.log(`ok    ${name}`) }
  catch (f) { fehler.push(`${name}: ${f.message}`); console.log(`FEHL  ${name}\n      ${f.message.split('\n')[0]}`) }
}

const gueltig = {
  proM2Eur: { '1.8|normal': 22, '1.8|engmaschig': 26, '2.8|normal': 20, '2.8|engmaschig': 24 },
  eurChf: 0.94, versandProNetzEur: 15, steuerProNetzChf: 3, dritteProNetzEur: 0,
}

/* --- Die Schnittstelle ----------------------------------------------------- */

await pruefe('ohne Anmeldung wird nichts gespeichert', async () => {
  const a = await ruf({ method: 'POST', body: gueltig, cookie: '' })
  assert.equal(a.code, 401)
  assert.equal((await ruf({})).daten.fassungen.length, 0)
})

await pruefe('ein fehlender m²-Satz wird abgewiesen, nicht als 0 gespeichert', async () => {
  const a = await ruf({ method: 'POST', body: { ...gueltig, proM2Eur: { ...gueltig.proM2Eur, '1.8|normal': '' } } })
  assert.equal(a.code, 400)
})

await pruefe('ein Kurs, der kein Euro-Kurs sein kann, wird abgewiesen', async () => {
  assert.equal((await ruf({ method: 'POST', body: { ...gueltig, eurChf: 95 } })).code, 400)
})

await pruefe('eine gueltige Fassung wird gespeichert und bekommt ein Datum', async () => {
  const a = await ruf({ method: 'POST', body: { ...gueltig, versandProNetzEur: '14,50' } })
  assert.equal(a.code, 201)
  assert.equal(a.daten.fassung.versandProNetzEur, 14.5, 'Komma gilt als Dezimalzeichen')
  assert.ok(a.daten.fassung.gueltigAb)
})

await pruefe('jede Speicherung ist eine neue Fassung; ohne Anmeldung sieht man nur die juengste', async () => {
  await new Promise((r) => setTimeout(r, 5))
  assert.equal((await ruf({ method: 'POST', body: gueltig })).code, 201)
  const drin = await ruf({})
  assert.equal(drin.daten.fassungen.length, 2)
  const draussen = await ruf({ cookie: '' })
  assert.equal(draussen.daten.fassungen.length, 1)
  assert.equal(draussen.daten.fassungen[0].versandProNetzEur, 15)
  assert.equal(draussen.koepfe['Cache-Control'], 'no-store')
})

/* --- Die Rechnung ---------------------------------------------------------- */

const netz = (extra = {}) => ({ id: 'p1', bezeichnung: 'Netz', detail: '', menge: 1, preisChf: 150, breiteCm: 100, hoeheCm: 150, ...extra })
const best = (extra = {}) => ({
  id: 'b1', referenz: 'A-1', art: 'bestellung', status: 'bestellen',
  eingang: '2026-06-01T10:00:00.000Z', geaendert: '2026-06-01T10:00:00.000Z',
  kunde: { name: 'Muster', email: '', telefon: '', strasse: '', plz: '', ort: '', bemerkung: '' },
  positionen: [netz()], summeChf: 150, montageChf: 0, anfahrtChf: 0, rabattChf: 0, ...extra,
})

ks.fassungenZuruecksetzen()
const vorher = {
  preis: estimateNetChf(100, 150), kosten: selbstkostenChf(100, 150),
  kargo: kostenPosten(best()).find((k) => k.art === 'kargo').betragChf,
}

await pruefe('ohne gespeicherte Fassung rechnet alles wie der Stand 2026', async () => {
  assert.equal(ks.saetze(), STAND_2026)
  const ware = Math.round(1.5 * 21 * 0.95 * 100) / 100
  assert.equal(herstellungChf(100, 150), ware)
  assert.equal(vorher.kosten, Math.round((ware + 13 + Math.round(ware * 0.081 * 100) / 100) * 100) / 100)
})

const neu = { ...gueltig, gueltigAb: '2027-01-15T09:00:00.000Z' }
ks.fassungenSetzen([neu])

await pruefe('nach dem Speichern gilt die neue Fassung, je Rahmen und Gewebe', async () => {
  assert.equal(herstellungChf(100, 150, 'normal', '1.8'), Math.round(1.5 * 22 * 0.94 * 100) / 100)
  assert.equal(herstellungChf(100, 150, 'normal', '2.8'), Math.round(1.5 * 20 * 0.94 * 100) / 100)
  assert.equal(herstellungChf(100, 150, 'engmaschig', '1.8'), Math.round(1.5 * 26 * 0.94 * 100) / 100)
})

await pruefe('der alte 1.5er-Rahmen rechnet wie der schmale, ohne Angabe wie der normale', async () => {
  assert.equal(herstellungChf(100, 150, 'normal', '1.5'), herstellungChf(100, 150, 'normal', '1.8'))
  assert.equal(herstellungChf(100, 150), herstellungChf(100, 150, 'normal', '2.8'))
})

await pruefe('Selbstkosten: Ware + Versand in EUR mal Kurs + Steuer als fester Betrag', async () => {
  const ware = herstellungChf(100, 150)
  assert.equal(selbstkostenChf(100, 150), Math.round((ware + 15 * 0.94 + 3) * 100) / 100)
})

await pruefe('die Beteiligung Dritter zaehlt in Kosten und Richtpreis, und null heisst: kein Posten', async () => {
  assert.equal(kostenPosten(best()).some((k) => k.id === 'b1-dritte'), false)
  ks.fassungenSetzen([{ ...neu, dritteProNetzEur: 10 }])
  const posten = kostenPosten(best({ positionen: [netz({ menge: 3 })] })).find((k) => k.id === 'b1-dritte')
  assert.equal(posten.betragChf, Math.round(3 * 10 * 0.94 * 100) / 100)
  assert.ok(selbstkostenChf(100, 150) > Math.round((herstellungChf(100, 150) + 15 * 0.94 + 3) * 100) / 100)
  ks.fassungenSetzen([neu])
})

await pruefe('ein offener Auftrag rechnet mit den neuen Saetzen', async () => {
  const kargo = kostenPosten(best()).find((k) => k.art === 'kargo').betragChf
  assert.equal(kargo, Math.round((15 * 0.94 + 3) * 100) / 100)
  assert.notEqual(kargo, vorher.kargo)
})

await pruefe('ein 2026 abgewickelter Auftrag behaelt seine Kosten', async () => {
  const fertig = best({
    status: 'ausliefern', ausgeliefertAm: '2026-07-01T10:00:00.000Z', bezahltAm: '2026-07-03T10:00:00.000Z',
  })
  assert.equal(kostenPosten(fertig).find((k) => k.art === 'kargo').betragChf, vorher.kargo)
  ks.fassungenZuruecksetzen()
  const ohneEinstellung = zahlenFuer(fertig)
  ks.fassungenSetzen([neu])
  assert.deepEqual(zahlenFuer(fertig), ohneEinstellung)
})

await pruefe('ausgeliefert, aber nicht bezahlt, ist nicht abgewickelt: neue Saetze', async () => {
  const halb = best({ status: 'ausliefern', ausgeliefertAm: '2026-07-01T10:00:00.000Z' })
  assert.notEqual(kostenPosten(halb).find((k) => k.art === 'kargo').betragChf, vorher.kargo)
})

await pruefe('der Verkaufspreis eines Auftrags bleibt, was er ist', async () => {
  const b = best({ summeChf: 175, positionen: [netz({ preisChf: 175 })] })
  assert.equal(zahlenFuer(b).erloesChf, 175)
})

await pruefe('der Richtpreis fuer neue Anfragen folgt den Saetzen', async () => {
  ks.fassungenSetzen([{ ...neu, proM2Eur: { '1.8|normal': 60, '1.8|engmaschig': 60, '2.8|normal': 60, '2.8|engmaschig': 60 } }])
  assert.ok(estimateNetChf(100, 150) > vorher.preis)
  ks.fassungenZuruecksetzen()
  assert.equal(estimateNetChf(100, 150), vorher.preis)
})

await pruefe('eine unbrauchbare Fassung vom Server wird uebergangen, nicht mit 0 gerechnet', async () => {
  ks.fassungenSetzen([{ ...neu, proM2Eur: { '1.8|normal': 0 } }])
  assert.equal(ks.saetze(), STAND_2026)
  ks.fassungenZuruecksetzen()
})

console.log(`\n${bestanden}/${bestanden + fehler.length} bestanden`)
if (fehler.length > 0) {
  console.log(`\nFehlgeschlagen:\n${fehler.map((f) => `  - ${f}`).join('\n')}`)
  process.exit(1)
}
