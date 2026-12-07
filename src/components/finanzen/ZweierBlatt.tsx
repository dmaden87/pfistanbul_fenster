import type { Abrechnung, Beteiligter } from '../../types'
import { beteiligte } from '../../data/kostenConfig'
import { formatChf } from '../../lib/format'
import { ueberweisung, ZWEI } from '../../lib/finanzen'
import type { AbrechnungZahlen } from '../../lib/pl'
import { fuelle, useSprache } from '../admin/sprache'

/**
 * Das Ergebnis einer Zweier-Abrechnung: Erloes, Kosten, Gewinn, und wer
 * wie viel bekommt. Dieselbe Darstellung fuer die Vorschau beim Ankreuzen
 * und fuer den gespeicherten Beleg.
 */
interface Props {
  zahlen: AbrechnungZahlen
  einkassiertVon: Beteiligter
}

export function ZweierSumme({ zahlen: z, einkassiertVon }: Props) {
  const { t } = useSprache()
  const u = ueberweisung({ summe: z.summe, einkassiertVon })
  return (
    <div className="fsumme">
      <div><span>{t.zErloes}</span><span className="fzahl">{formatChf(z.erloesChf)}</span></div>
      <div><span>− {t.fKostenAuftraege}</span><span className="fzahl">−{formatChf(z.warenkostenChf)}</span></div>
      <div><span>− {t.fAbAusgaben}</span><span className="fzahl">−{formatChf(z.betriebskostenChf)}</span></div>
      <div className="fsumme__strich"><span>{t.fGewinn}</span><span className="fzahl">{formatChf(z.verteilbarChf)}</span></div>
      <div className="fpersonen">
        {ZWEI.map((wer) => (
          <div key={wer}>
            <small>{beteiligte[wer]}</small>
            <b>{formatChf(z.summe[wer])}</b>
            <small>{fuelle(t.fZurueckPlus, {
              zurueck: formatChf(z.rueckzahlung[wer]), anteil: formatChf(z.anteile[wer]),
            })}</small>
          </div>
        ))}
      </div>
      <p className="fsumme__ueberweisung">
        {u
          ? fuelle(t.fUeberweist, { von: beteiligte[u.von], an: beteiligte[u.an], betrag: formatChf(u.betragChf) })
          : t.fNichtsZuUeberweisen}
      </p>
    </div>
  )
}

/** Der ganze Beleg: welche Auftraege, welche Kosten, und die Summe. */
export function ZweierBlatt({ abrechnung: a }: { abrechnung: Abrechnung }) {
  const { t } = useSprache()
  const kasse = a.einkassiertVon ?? 'deniz'
  return (
    <div className="fblatt">
      <div className="fblatt__listen">
        <div>
          <h3>{t.fAbAuftraege}</h3>
          <ul className="fzeilen">
            {a.auftraege.map((x) => (
              <li key={x.bestellungId}>
                <span>{x.kunde} <span className="fklein fklein--inline">{x.referenz}</span></span>
                <span className="fzahl">{formatChf(x.erloesChf)}</span>
              </li>
            ))}
          </ul>
          <h3>{t.zKosten}</h3>
          <ul className="fzeilen">
            {a.posten.map((p) => (
              <li key={`${p.bestellungId ?? p.auslageId ?? ''}:${p.postenId}`}>
                <span>
                  {p.bezeichnung ?? ({ herstellung: t.fNetze, lieferung: t.fVersand, mwst: t.fEinfuhrKurz } as Record<string, string>)[p.art] ?? p.art}
                  {p.kunde && <span className="fklein fklein--inline"> · {p.kunde}</span>}
                  <span className="fklein fklein--inline"> · {beteiligte[p.traeger]}</span>
                </span>
                <span className="fzahl">{formatChf(p.betragChf)}</span>
              </li>
            ))}
          </ul>
          <p className="fklein">{t.fEinkassiert}: {beteiligte[kasse]}</p>
        </div>
        <ZweierSumme zahlen={a} einkassiertVon={kasse} />
      </div>
    </div>
  )
}
