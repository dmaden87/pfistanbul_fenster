import type { Beteiligter, Kostensaetze } from '../types'

/**
 * Was uns ein Netz kostet, und wie der Gewinn aufgeteilt wird.
 *
 * GETRENNT VON shopConfig, und das mit Absicht: Dort stehen die Zahlen, die
 * die Kundschaft sieht. Hier stehen die, die nur uns etwas angehen. Ein
 * Versehen beim Bearbeiten soll nicht aus einer Einkaufszahl eine
 * Verkaufszahl machen.
 */

/**
 * BORA RECHNET NACH QUADRATMETERN - SEIT OKTOBER 2026 AUSDRUECKLICH.
 *
 * Davor standen hier sieben aus echten Angeboten zurueckgerechnete Preise
 * und eine Gerade ueber den UMFANG, die sie auf 0.37 EUR genau traf. Diese
 * Formel ist Geschichte, und nicht weil sie schlecht war: Weil Boras Preise
 * uneinheitlich waren - der Satz je Quadratmeter schwankte zwischen 17.90
 * und 35.81 -, haben wir uns mit ihm auf einen festen m2-Preis geeinigt.
 * Eine Formel, die alte Angebote genau trifft, beschreibt damit eine
 * Preisliste, die es nicht mehr gibt.
 *
 *   normales Gewebe      21 EUR/m2
 *   engmaschiges Gewebe  25 EUR/m2
 *
 * UND DIE RAHMENDICKE KOSTET NICHTS MEHR. Bis November 2026 rechnete Bora
 * den schmalen Rahmen teurer als den gewoehnlichen (zuletzt 35 gegen 28);
 * seit den endgueltigen Preisen kosten beide dasselbe, und aus dem 1.5er
 * ist ein 1.8er geworden. Was den Satz bewegt, ist seither das Gewebe.
 *
 * Die Zahlen davor, der Reihe nach: 30 und 35 im Oktober, dann 28 und 35,
 * jetzt 21 und 25 - nicht nach Rahmen, sondern nach Gewebe.
 *
 * DIE SIEBEN MESSPUNKTE STEHEN NICHT MEHR IM TEST. Sie zu behalten hiesse,
 * die Formel gegen eine Vereinbarung zu pruefen, die abgeloest wurde - der
 * Test waere rot, obwohl alles stimmt. Was jetzt geprueft wird, ist die
 * Vereinbarung selbst: Flaeche mal Satz, und der Aufschlag fuer das
 * engmaschige Gewebe.
 *
 * DIESE ZAHLEN BEWEGEN AUCH DEN VERKAUFSPREIS. src/lib/estimate.ts rechnet
 * den Richtpreis aus diesen Kosten; wird der Einkauf teurer, steigt er mit,
 * statt still Marge zu verlieren - und wer hier etwas aendert, aendert mit,
 * was auf der Startseite steht.
 */
export const kostenConfig = {
  /**
   * Was Bora je Quadratmeter verlangt, NACH GEWEBE.
   *
   * NICHT MEHR NACH RAHMENDICKE, und das ist die Aenderung vom November
   * 2026: Der schmale Rahmen (jetzt 1.8 statt 1.5 cm) und der gewoehnliche
   * 2.8er kosten dasselbe. Was den Preis bewegt, ist das Gewebe - das
   * dickere, engmaschige kostet mehr.
   *
   * Die Schluessel sind dieselben wie in NETZARTEN. Wer dort einen
   * hinzufuegt, muss hier einen Preis nennen, sonst rechnet das Netz mit
   * dem Normalsatz weiter, als waere nichts gewesen.
   */
  proM2Eur: { normal: 21, engmaschig: 25 } as Record<string, number>,

  /** Der Satz, wenn keine Netzart dasteht – Alteintraege tragen keine. */
  proM2StandardEur: 21,

  /**
   * Umrechnung Euro in Franken. EINE ZAHL, VON HAND GEPFLEGT.
   *
   * Bewusst kein Kurs je Sendung und keine Historie: Bora stellt in Euro,
   * wir rechnen in Franken, und der Kurs schwankt weniger als die Preise.
   * Wer ihn anpasst, aendert damit rueckwirkend alle Kostenschaetzungen –
   * nicht aber die Betraege, die in einer Bestellung bereits eingetragen
   * sind. Die stehen in Franken und bleiben stehen.
   */
  eurChf: 0.95,

  /**
   * Einfuhrsteuer auf dem Warenwert, als Anteil.
   *
   * Wir sind nicht mehrwertsteuerpflichtig (unter 100 000 Franken Umsatz),
   * also gibt es keinen Vorsteuerabzug: Diese Steuer ist schlicht Kosten.
   * Sie faellt auf die Ware an, nicht auf Fracht und nicht auf unsere
   * Montage.
   */
  einfuhrsteuer: 0.081,

  /**
   * Fracht je Netz in Franken.
   *
   * EINE PAUSCHALE, UND SIE IST EINE. Deniz' Angabe aus den Abrechnungen:
   * rund 13 Franken je Netz im Schnitt ueber verschiedene Groessen. Zuerst
   * standen hier 12 - die Zahl stammte aus einer einzelnen Sendung, die
   * jetzige aus mehreren. Ein grosses Paket kostet mehr, ein kleines weniger - weil die
   * Fracht je SENDUNG anfaellt und nicht je Netz, laesst sich der Anteil
   * eines einzelnen Netzes ohnehin nur verteilen, nicht messen.
   *
   * Was dieser Wert bewegt: Mit ihm stehen Boras Frachtkosten in der Liste
   * "Wem wir was schulden" und in der Marge. Ohne ihn fehlten sie ganz, und
   * die Marge sah um rund acht Prozentpunkte besser aus, als sie ist.
   *
   * Kommt eine Rechnung mit dem echten Betrag, wird er am Auftrag erfasst
   * und schlaegt diese Pauschale - wie ueberall sonst auch.
   */
  frachtProNetzChf: 13,
} as const

/**
 * DIE EINGEBAUTE FASSUNG "STAND 2026" der Kostensaetze.
 *
 * Seit Dezember 2026 werden die Kostensaetze im Admin unter "Einstellungen"
 * gepflegt (src/lib/kostensaetze.ts). Diese Fassung gilt fuer alles, was vor
 * der ersten dort gespeicherten Fassung liegt, und solange noch keine
 * gespeichert ist. Sie rechnet mit genau den Zahlen oben - Steuer als
 * Anteil am Warenwert, Fracht als Pauschale in Franken -, damit kein
 * Auftrag von 2026 seine Kosten wechselt, nur weil es die Seite jetzt gibt.
 */
export const STAND_2026: Kostensaetze = {
  gueltigAb: '2000-01-01T00:00:00.000Z',
  proM2Eur: {
    '1.8|normal': kostenConfig.proM2Eur.normal,
    '1.8|engmaschig': kostenConfig.proM2Eur.engmaschig,
    '2.8|normal': kostenConfig.proM2Eur.normal,
    '2.8|engmaschig': kostenConfig.proM2Eur.engmaschig,
  },
  eurChf: kostenConfig.eurChf,
  versandProNetzEur: Math.round((kostenConfig.frachtProNetzChf / kostenConfig.eurChf) * 100) / 100,
  steuerProNetzChf: 0,
  dritteProNetzEur: 0,
  alt: { steuerAnteilWare: kostenConfig.einfuhrsteuer, versandProNetzChf: kostenConfig.frachtProNetzChf },
}

/**
 * Was die Einstellungsseite vorschlaegt, solange dort nichts gespeichert ist.
 *
 * Die Saetze sind die von 2026. Der Versand entspricht den bisherigen 13
 * Franken. Die Steuer von 3 Franken je Netz sind 8.1 Prozent auf ein
 * durchschnittliches Netz samt Fracht - beim Zoll gehoert die Fracht zur
 * Bemessungsgrundlage, was die alte Rechnung uebersah.
 */
export const VORSCHLAG_SAETZE: Omit<Kostensaetze, 'gueltigAb'> = {
  proM2Eur: { ...STAND_2026.proM2Eur },
  eurChf: kostenConfig.eurChf,
  versandProNetzEur: 13.7,
  steuerProNetzChf: 3,
  dritteProNetzEur: 0,
}

export const beteiligte: Record<Beteiligter, string> = {
  bora: 'Bora',
  ufuk: 'Ufuk',
  deniz: 'Deniz',
}

/**
 * WER DIE KOSTEN EINES AUFTRAGS AUSLEGT, solange nichts anderes erfasst ist.
 *
 * Bora kauft die Netze ein, bezahlt die Fracht und streckt beim Zoll vor –
 * also stehen diese drei Posten zunaechst bei ihm offen. Erfasst jemand
 * einen Posten von Hand, gilt, was dort steht.
 */
export const standardTraeger = {
  herstellung: 'bora',
  lieferung: 'bora',
  mwst: 'bora',
} as const

/**
 * Wie der Gewinn verteilt wird – ZWEI TOEPFE.
 *
 * Die Ware kauft Bora ein, also ist er daran beteiligt. Montage und Anfahrt
 * sind die Arbeit von Ufuk und Deniz; wer hinfaehrt und schraubt, teilt den
 * Ertrag unter sich auf. Deshalb zwei Verteilschluessel statt einem.
 *
 * Die laufenden Betriebskosten (Marketing, Infrastruktur) mindern den
 * Warentopf: Sie tragen das Geschaeft als Ganzes, und Bora traegt als
 * Partner mit. Soll er davon verschont bleiben, gehoert `betriebskosten`
 * unten auf 'montage' umgestellt – eine Zeile.
 */
export const verteilung = {
  ware: { bora: 0.2, ufuk: 0.4, deniz: 0.4 },
  montage: { bora: 0, ufuk: 0.5, deniz: 0.5 },
  /** Aus welchem Topf die Betriebskosten bezahlt werden. */
  betriebskosten: 'ware' as 'ware' | 'montage',
} as const
