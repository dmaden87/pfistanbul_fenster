import { createContext, useContext } from 'react'

/**
 * Der Adminbereich auf Deutsch oder Türkisch.
 *
 * Grund: Ufuk arbeitet mit derselben Liste, und seine Sprache ist Türkisch.
 * Eine Verwaltungsmaske, die man nur zur Hälfte versteht, führt zu Fehlern,
 * die niemand bemerkt – gerade bei Massen und Öffnungsrichtungen.
 *
 * Beide Fassungen stehen unten NEBENEINANDER, ein Paar je Eintrag. Das ist
 * absichtlich: So sieht man beim Ändern sofort, ob die andere Sprache
 * nachgeführt ist, und Ufuk kann eine schiefe Übersetzung an genau einer
 * Stelle geraderücken.
 *
 * Nicht übersetzt werden Beträge: CHF bleibt in Schweizer Schreibweise
 * (1'234.50), weil die Zahlen mit Rechnungen und Belegen übereinstimmen
 * müssen. Datumsangaben folgen der gewählten Sprache.
 */

export type AdminSprache = 'deutsch' | 'tuerkisch'

/** [deutsch, türkisch] */
type Paar = readonly [string, string]

const PAARE = {
  /* --- Allgemein --------------------------------------------------------- */
  sprache: ['Sprache', 'Dil'],
  deutsch: ['Deutsch', 'Almanca'],
  tuerkisch: ['Türkisch', 'Türkçe'],
  laedt: ['Wird geladen …', 'Yükleniyor …'],
  aktualisieren: ['Aktualisieren', 'Yenile'],
  zahlen: ['Zahlen', 'Rakamlar'],

  /* --- Die drei Bereiche ------------------------------------------------- */
  bereiche: ['Bereiche des Admins', 'Yönetim bölümleri'],
  bereichAuftraege: ['Aufträge', 'Siparişler'],
  bereichFinanzen: ['Finanzen', 'Finans'],
  bereichEinstellungen: ['Einstellungen', 'Ayarlar'],

  /* --- Einstellungen ----------------------------------------------------- */
  einstTitel: ['Einstellungen', 'Ayarlar'],
  einstEinleitung: [
    'Gilt ab Speichern für alle Aufträge, die noch nicht ausgeliefert und bezahlt sind, und für den Preisrechner der Webseite. Verkaufspreise bestehender Aufträge bleiben.',
    'Kaydedildiği andan itibaren teslim edilip ödenmemiş tüm siparişler ve sitedeki fiyat hesaplayıcı için geçerlidir. Mevcut siparişlerin satış fiyatları değişmez.',
  ],
  einstKostenM2: ['Einkauf je m²', 'm² başına alış'],
  einstRahmen: ['Rahmen', 'Kasa'],
  einstGewebeNormal: ['Gewebe normal', 'Normal tül'],
  einstGewebeEng: ['Gewebe engmaschig', 'Sık dokulu tül'],
  einstKurs: ['Euro-Kurs: 1 EUR =', 'Euro kuru: 1 EUR ='],
  einstJeNetz: ['Kosten pro Netz', 'Sineklik başına maliyet'],
  einstVersand: ['Ø Versandkosten', 'Ø Kargo'],
  einstSteuer: ['Ø Einfuhrsteuer und Zoll', 'Ø İthalat vergisi ve gümrük'],
  einstDritte: ['Ø Beteiligung Dritte', 'Ø Üçüncü kişi payı'],
  einstDritteHinweis: [
    'Fixbetrag je Netz, zum Beispiel für eine Person, die in der Türkei die Lieferungen übernimmt. 0 heisst: niemand.',
    'Sineklik başına sabit tutar, örneğin Türkiye’de teslimatları üstlenen bir kişi için. 0: kimse yok.',
  ],
  einstSpeichern: ['Speichern', 'Kaydet'],
  einstGespeichert: ['Gespeichert. Die neuen Werte gelten ab jetzt.', 'Kaydedildi. Yeni değerler şimdiden geçerli.'],
  einstNochNie: [
    'Noch nichts gespeichert: Es gilt der Stand 2026, die Felder zeigen einen Vorschlag.',
    'Henüz kaydedilmedi: 2026 durumu geçerli, alanlarda bir öneri var.',
  ],
  einstGiltSeit: ['Gilt seit', 'Geçerli'],
  einstBeispiel: ['Beispiel: Netz 100 × 150 cm', 'Örnek: 100 × 150 cm sineklik'],
  einstSelbstkosten: ['Kosten', 'Maliyet'],
  einstRichtpreis: ['Richtpreis', 'Tavsiye fiyat'],
  einstVerlauf: ['Frühere Fassungen', 'Önceki sürümler'],
  einstStand2026: ['Stand 2026 (eingebaut)', '2026 durumu (yerleşik)'],
  einstUngueltig: ['Bitte alle Felder mit einer Zahl füllen; die m²-Sätze und der Kurs dürfen nicht 0 sein.', 'Lütfen tüm alanlara sayı girin; m² fiyatları ve kur 0 olamaz.'],
  einstAnmelden: ['Bitte zuerst unter «Aufträge» anmelden.', 'Lütfen önce «Siparişler» bölümünden giriş yapın.'],
  abmelden: ['Abmelden', 'Çıkış'],
  zurSeite: ['Zur Seite', 'Siteye'],
  zurueckZurListe: ['Zurück zur Liste', 'Listeye dön'],
  abbrechen: ['Abbrechen', 'Vazgeç'],
  ja: ['Ja', 'Evet'],
  nein: ['Nein', 'Hayır'],
  nichtsHier: ['Nichts hier.', 'Burada bir şey yok.'],
  wirdGespeichert: ['Wird gespeichert …', 'Kaydediliyor …'],

  /* --- Anmeldung --------------------------------------------------------- */
  adminbereich: ['Adminbereich', 'Yönetim'],
  passwort: ['Passwort', 'Şifre'],
  anmelden: ['Anmelden', 'Giriş'],
  wirdGeprueft: ['Wird geprüft …', 'Kontrol ediliyor …'],
  zurueckZurSeite: ['Zurück zur Seite', 'Siteye dön'],
  nochNichtEingerichtet: ['Der Bereich ist noch nicht fertig eingerichtet:', 'Bu bölüm henüz tam kurulmadı:'],
  speicherFehlt: ['Es fehlt der Speicher.', 'Veri deposu eksik.'],
  speicherFehltSatz: [
    'In Vercel unter Storage ein Upstash-Redis anlegen und mit diesem Projekt verbinden. Die Zugangsdaten setzt Vercel danach selbst.',
    'Vercel’de Storage altında bir Upstash-Redis oluşturup bu projeye bağlayın. Erişim bilgilerini Vercel kendisi ayarlar.',
  ],
  passwortFehlt: ['Es fehlt das Passwort.', 'Şifre eksik.'],
  passwortFehltSatz: [
    'In Vercel die Umgebungsvariable ADMIN_PASSWORT anlegen – mindestens acht Zeichen, ohne VITE_ davor, damit sie nicht im Browser landet.',
    'Vercel’de ADMIN_PASSWORT ortam değişkenini oluşturun – en az sekiz karakter, başında VITE_ olmadan, tarayıcıya düşmesin diye.',
  ],
  neuDeployen: ['Nach beidem einmal neu deployen.', 'İkisinden sonra bir kez yeniden deploy edin.'],

  /* --- Bestellliste ------------------------------------------------------ */
  bestellungen: ['Bestellungen', 'Siparişler'],
  bestellung: ['Bestellung', 'Sipariş'],
  bestellungErfassen: ['Bestellung erfassen', 'Sipariş gir'],
  erfassenSchliessen: ['Erfassen schliessen', 'Girişi kapat'],
  insgesamt: ['insgesamt', 'toplam'],
  davonNeu: ['davon', 'bunlardan'],
  neuKlein: ['neu', 'yeni'],
  inOfferte: ['in Offerte', 'teklifte'],

  /* --- Die sieben Phasen und das Archiv ----------------------------------- */
  phaseNeu: ['Neu', 'Yeni'],
  phaseNeuSatz: [
    'Eingegangen. Annehmen – oder absagen, wenn es Spam oder ein Doppel ist.',
    'Geldi. Kabul edin – ya da spam veya kopya ise iptal edin.',
  ],
  phaseKlaerung: ['Auftrag klären', 'Siparişi netleştir'],
  phaseKlaerungSatz: [
    'Termin beim Kunden, ausmessen, Netze erfassen. Weiter, sobald alle Angaben da sind.',
    'Müşteride randevu, ölçüm, sineklikleri girin. Tüm bilgiler tamam olunca devam.',
  ],
  phaseOfferte: ['Angebot erstellen', 'Teklif hazırlama'],
  phaseOfferteSatz: [
    'Preise prüfen, Montage, Anfahrt und Rabatt setzen, Offerte verschicken.',
    'Fiyatları kontrol edin, montaj, yol ve indirimi ayarlayın, teklifi gönderin.',
  ],
  phaseZusage: ['Warten auf Zusage', 'Onay bekleniyor'],
  phaseZusageSatz: [
    'Die Offerte ist beim Kunden. Zusage → Bestellen, Nachbessern → zurück zum Angebot, Absage → Archiv.',
    'Teklif müşteride. Onay → Sipariş, düzeltme → teklife geri, ret → Arşiv.',
  ],
  phaseBestellen: ['Bereit zum Bestellen', 'Siparişe hazır'],
  phaseBestellenSatz: [
    'Zugesagt, aber noch nicht beim Lieferanten bestellt.',
    'Onaylandı ama henüz tedarikçiye sipariş verilmedi.',
  ],
  phaseBora: ['Beim Lieferanten', 'Tedarikçide'],
  phaseBoraSatz: [
    'Bestellt. Sobald die Sendung läuft: Haken «Unterwegs» und, wenn es eine gibt, die Sendungsnummer.',
    'Sipariş verildi. Gönderi yola çıkınca: «Yolda» işareti ve varsa gönderi numarası.',
  ],
  phaseAusliefern: ['Ausliefern', 'Teslim etme'],
  phaseAusliefernSatz: [
    'Die Ware ist da. Termin machen, übergeben, kassieren.',
    'Mal geldi. Randevu alın, teslim edin, tahsil edin.',
  ],
  phaseArchiv: ['Archiv', 'Arşiv'],
  phaseArchivSatz: [
    'Abgeschlossen oder abgesagt. Bleibt zum Nachschlagen stehen.',
    'Tamamlandı veya iptal edildi. Bakmak için burada kalır.',
  ],

  zuTun: ['in Arbeit', 'devam eden'],
  seitTagen: ['seit {n} Tagen hier', '{n} gündür burada'],
  entfaelltMarke: ['Katalogware – Klärung und Offerte entfallen', 'Katalog ürünü – netleştirme ve teklif yok'],
  zugesagtMarke: ['zugesagt am', 'onaylandı'],
  zahlungAusstehendMarke: ['Onlinezahlung nicht eingegangen', 'Online ödeme gelmedi'],
  angabenFehlenMarke: ['{n} Angabe(n) fehlen', '{n} bilgi eksik'],
  einkaufspreiseStand: ['{da} von {alle} Einkaufspreisen da', '{alle} alış fiyatından {da} tanesi var'],
  restbetrag: ['Rest offen', 'Kalan'],

  /* --- Angebot zusammenstellen -------------------------------------------- */
  angebotTitel: ['Angebot zusammenstellen', 'Teklifi oluştur'],
  /*
   * Wegweiser im Preisblock. Wer hier steht, offeriert gerade - und genau
   * dann faellt auf, dass ein Netz zu viel drin ist. Die Liste hier kann
   * nur Preise; entfernt wird im Netz-Editor, und der liegt zwei Klicks
   * entfernt hinter einer Klappe. Ohne diesen Satz sucht man ihn nicht.
   */
  netzZuVielSatz: [
    'Ein Netz zu viel? Unter „Netze und Angaben anzeigen“ lässt sich jedes einzeln entfernen.',
    'Fazla bir sineklik mi var? „Sineklikleri ve bilgileri göster“ altında tek tek kaldırabilirsin.',
  ],
  angebotSatz: [
    'Der Rechner schlägt je Netz einen Preis vor – denselben, den die Kundschaft auf der Seite sieht. Überschreibe ihn, wo es nötig ist; der Vorschlag bleibt daneben stehen.',
    'Hesaplayıcı her sineklik için bir fiyat önerir – müşterinin sitede gördüğü fiyatın aynısı. Gerekirse üzerine yazın; öneri yanında kalır.',
  ],
  richtpreisMarke: ['Preise noch nicht festgelegt', 'Fiyatlar henüz belirlenmedi'],
  preiseFestgelegtAm: ['Angebot festgelegt am', 'Teklif belirlendi'],
  verkaufJeStueck: ['Verkauf / Stück', 'Satış / adet'],
  richtpreisSpalte: ['Vorschlag / Stück', 'Öneri / adet'],
  abweichungSpalte: ['Abweichung', 'Fark'],
  richtpreiseUebernehmen: ['Vorschlag für alle übernehmen', 'Öneriyi tümüne uygula'],
  keinVorschlag: [
    'Für dieses Netz gibt es keinen Vorschlag – es fehlen die Masse.',
    'Bu sineklik için öneri yok – ölçüler eksik.',
  ],
  postenTitel: ['Dazu oder davon ab', 'Ekle veya çıkar'],
  postenAnfahrt: ['Anfahrt verrechnen', 'Yol ücreti ekle'],
  postenRabatt: ['Rabatt geben', 'İndirim ver'],
  anfahrtBetrag: ['Anfahrt (CHF)', 'Yol (CHF)'],
  anfahrtSatz: [
    'Im {gebiet} kostenlos, ausserhalb {preis} pauschal. Aktiv mit 0.00 heisst auf der Offerte «kostenlos» – das ist ein Argument und soll dastehen.',
    '{gebiet} içinde ücretsiz, dışında {preis} sabit. 0.00 ile aktif olması teklifte «ücretsiz» demektir – bu bir argüman, görünsün.',
  ],
  anfahrtSumme: ['Anfahrt', 'Yol'],
  kostenlos: ['kostenlos', 'ücretsiz'],
  totalSumme: ['Total', 'Toplam'],
  rabattSumme: ['Rabatt', 'İndirim'],
  rabattBetrag: ['Rabatt auf die Bestellung (CHF)', 'Siparişe indirim (CHF)'],
  rabattText: ['Bezeichnung des Rabatts', 'İndirimin adı'],
  rabattTextBeispiel: ['z. B. Kennenlernrabatt', 'örn. tanışma indirimi'],
  knopfPreiseFestlegen: ['Angebot festlegen', 'Teklifi belirle'],
  knopfPreiseAendern: ['Angebot ändern', 'Teklifi değiştir'],
  preisFehltSatz: [
    'Jedes Netz braucht einen Verkaufspreis über 0.',
    'Her sinekliğin 0’dan büyük bir satış fiyatı olmalı.',
  ],

  /* --- Felder je Phase --------------------------------------------------- */
  klaerungTermin: ['Termin Auftragsklärung', 'Netleştirme randevusu'],
  montageTermin: ['Liefer-/Montagetermin', 'Teslim/montaj tarihi'],
  zahlungKommentar: ['Zur Zahlung (bar, TWINT, Rate …)', 'Ödeme notu (nakit, TWINT, taksit …)'],
  speichern: ['Speichern', 'Kaydet'],

  /* --- Art und Quelle ---------------------------------------------------- */
  artBestellung: ['Bestellung', 'Sipariş'],
  artAnfrage: ['Anfrage Sondermass', 'Özel ölçü talebi'],
  artZahlung: ['Anfrage Zahlung', 'Ödeme talebi'],
  quelleWeb: ['über die Seite', 'site üzerinden'],
  quelleWhatsapp: ['WhatsApp', 'WhatsApp'],
  quelleInstagram: ['Instagram', 'Instagram'],
  quelleTelefon: ['Telefon', 'Telefon'],
  quellePersoenlich: ['persönlich', 'yüz yüze'],

  /* --- Bestellkarte ------------------------------------------------------ */
  fuerDieLieferrunde: ['für die Lieferrunde', 'sevkiyat turu için'],
  netz: ['Netz', 'sineklik'],
  netzeMehrzahl: ['Netze', 'sineklik'],
  nochKeineNetze: ['noch keine Netze', 'henüz sineklik yok'],
  mitMontage: ['mit Montage', 'montaj dahil'],
  netzeAnzeigen: ['Netze und Angaben anzeigen', 'Sineklikleri ve bilgileri göster'],
  zuklappen: ['Zuklappen', 'Kapat'],
  keineEmail: ['keine E-Mail', 'e-posta yok'],
  eingang: ['Eingang', 'Geliş'],
  zuletztGeaendert: ['zuletzt geändert', 'son değişiklik'],
  ausgemessen: ['Ausgemessen', 'Ölçüldü'],
  offerteVersendet: ['Offerte versendet', 'Teklif gönderildi'],
  am: ['am', 'tarihinde'],
  ohneAntwortSeit: ['seit {n} Tagen ohne Antwort', '{n} gündür cevap yok'],
  keineNetzeErfasst: ['Noch keine Netze erfasst.', 'Henüz sineklik girilmedi.'],
  netzeBearbeiten: ['Netze bearbeiten', 'Sineklikleri düzenle'],
  offerteAnzeigen: ['Offerte anzeigen', 'Teklifi göster'],
  interneNotiz: ['Interne Notiz', 'İç not'],
  notizSpeichern: ['Notiz speichern', 'Notu kaydet'],
  datenLoeschen: ['Daten löschen', 'Verileri sil'],
  endgueltigLoeschen: ['Endgültig löschen?', 'Kalıcı olarak silinsin mi?'],
  jaDatenEntfernen: ['Ja, Daten entfernen', 'Evet, verileri sil'],
  abgesagtMarke: ['abgesagt', 'iptal'],
  erledigtMarke: ['erledigt', 'tamam'],
  bezahltMarke: ['bezahlt', 'ödendi'],

  /* --- Zahlung ----------------------------------------------------------- */
  zahltBeiUebergabe: ['zahlt bei Übergabe', 'teslimde ödüyor'],
  onlineBezahltAm: ['online bezahlt am', 'online ödendi'],
  onlineAbgebrochen: ['Onlinezahlung abgebrochen', 'Online ödeme iptal edildi'],
  onlineOffen: ['Onlinezahlung noch offen', 'Online ödeme henüz açık'],
  ratenwunsch: ['Ratenwunsch', 'Taksit isteği'],
  achtungBezahlt: [
    'Achtung: Bezahlt wurden {bezahlt}, die Bestellung steht jetzt auf {summe} – {richtung} {differenz}. Über Stripe nachbuchen oder zurückerstatten.',
    'Dikkat: {bezahlt} ödendi, sipariş şimdi {summe} – {richtung} {differenz}. Stripe üzerinden tamamlayın veya iade edin.',
  ],
  offenRichtung: ['offen', 'eksik'],
  zuVielRichtung: ['zu viel bezahlt', 'fazla ödendi'],

  /* --- Knoepfe je Phase -------------------------------------------------- */
  knopfAngenommen: ['Angenommen – Auftrag klären', 'Kabul edildi – siparişi netleştir'],
  knopfGeprueftBestellen: ['Geprüft – bereit zum Bestellen', 'Kontrol edildi – siparişe hazır'],
  knopfBeiBoraBestellt: ['Beim Lieferanten bestellt', 'Tedarikçiye sipariş verildi'],
  knopfPaketBestellt: ['Ganzes Paket bei Bora bestellt', 'Tüm paketi Bora’ya sipariş ver'],
  knopfKlaerungFertig: ['Auftrag geklärt – Angebot rechnen', 'Sipariş netleşti – teklifi hesapla'],
  knopfOfferteAnzeigen: ['Offerte anzeigen', 'Teklifi göster'],
  knopfOfferteRaus: ['Offerte ist raus', 'Teklif gönderildi'],
  knopfKundeZugesagt: ['Kunde hat zugesagt', 'Müşteri onayladı'],
  knopfAenderungswunsch: ['Änderungswunsch – zurück zur Klärung', 'Değişiklik isteği – netleştirmeye dön'],
  knopfNachbessern: ['Offerte nachbessern – zurück zum Angebot', 'Teklifi düzelt – teklife geri'],
  knopfZusageZurueck: ['Zusage zurücknehmen', 'Onayı geri al'],
  knopfAbsagen: ['Absagen', 'İptal et'],
  knopfUebergeben: ['Übergeben & bezahlt', 'Teslim edildi & ödendi'],
  knopfNurAusgeliefert: ['nur übergeben', 'sadece teslim edildi'],
  knopfBezahlt: ['Bezahlt', 'Ödendi'],
  knopfWiederOeffnen: ['Wieder öffnen', 'Yeniden aç'],
  knopfZurueck: ['Zurück zu «{phase}»', '«{phase}» aşamasına dön'],

  /* --- Absage: warum ------------------------------------------------------ */
  absageWarum: ['Absagen – warum?', 'İptal – neden?'],
  grundSpam: ['Spam / Test', 'Spam / deneme'],
  grundDoppelt: ['Doppelt erfasst', 'Çift kayıt'],
  grundKeineAntwort: ['Keine Antwort vom Kunden', 'Müşteriden cevap yok'],
  grundKunde: ['Kunde will nicht mehr', 'Müşteri vazgeçti'],
  grundZuTeuer: ['Zu teuer', 'Çok pahalı'],
  grundStorno: ['Storno nach Zusage', 'Onaydan sonra iptal'],
  abgesagtWeil: ['abgesagt', 'iptal'],

  /* --- Paket -------------------------------------------------------------- */
  fuerPaketGewaehlt: ['fürs Paket gewählt', 'paket için seçildi'],
  auswahlAufheben: ['Auswahl aufheben', 'Seçimi kaldır'],

  /* --- Netz-Editor ------------------------------------------------------- */
  anzahlKurz: ['Anz.', 'Adet'],
  bezeichnungRaum: ['Bezeichnung / Raum', 'Tanım / Oda'],
  breiteCm: ['Breite cm', 'Genişlik cm'],
  hoeheCm: ['Höhe cm', 'Yükseklik cm'],
  preisChf: ['Preis CHF', 'Fiyat CHF'],
  preisGerechnet: ['Richtpreis gerechnet', 'Hesaplanan fiyat'],
  preisGerechnetSatz: [
    'Der Preis wird aus den Massen gerechnet – derselbe Richtpreis, den die Kundschaft auf der Seite sieht. Festgelegt wird der Verkaufspreis später unter „Angebot erstellen“; ein dort von Hand gesetzter Preis bleibt stehen, solange die Masse gleich bleiben.',
    'Fiyat ölçülerden hesaplanır – müşterinin sitede gördüğü tahmini fiyatın aynısı. Satış fiyatı daha sonra „Teklif hazırlama“ altında belirlenir; orada elle girilen fiyat, ölçüler değişmediği sürece korunur.',
  ],
  rahmendicke: ['Rahmendicke', 'Kasa kalınlığı'],
  rahmen: ['Rahmen', 'Kasa'],
  netzSpalte: ['Netz', 'Tül'],
  mechanismus: ['Mechanismus', 'Mekanizma'],
  oeffnungVonInnen: ['Öffnungsrichtung, von innen gesehen', 'Açılma yönü, içeriden bakıldığında'],
  nochOffen: ['— noch offen —', '— henüz boş —'],
  netzNummer: ['Netz', 'Sineklik'],
  setAusKatalog: ['Set aus dem Katalog', 'Katalogdan set'],
  netzHinzufuegen: ['Netz hinzufügen', 'Sineklik ekle'],
  katalogprodukt: ['Katalogprodukt', 'Katalog ürünü'],
  bitteWaehlen: ['— wählen —', '— seçin —'],
  einzelneNetze: ['Einzelne Netze', 'Tek sineklikler'],
  setsGruppe: ['Sets', 'Setler'],
  katalogFehlt: [
    'Jedes Netz braucht ein Katalogprodukt. Masse, Bauart und Preis kommen aus dem Katalog.',
    'Her sineklik için bir katalog ürünü seçin. Ölçü, yapı ve fiyat katalogdan gelir.',
  ],
  katalogSatz: [
    'Katalogware: Produkt wählen, Anzahl und Raum anpassen. Masse, Bauart und Preis stehen im Katalog und werden hier nicht geändert.',
    'Katalog ürünü: ürünü seçin, adet ve odayı ayarlayın. Ölçü, yapı ve fiyat katalogdadır, burada değişmez.',
  ],
  netzeSpeichern: ['Netze speichern', 'Sineklikleri kaydet'],
  // Fuer die Vorlesehilfe, zusammen mit der Nummer: "Netz 3 entfernen".
  netzEntfernen: ['entfernen', 'kaldır'],
  // Die sichtbare Beschriftung. Sie nennt die Sache beim Namen - ein blankes
  // Kreuz wurde im Betrieb nicht als Entfernen erkannt.
  netzWegKnopf: ['Dieses Netz entfernen', 'Bu sinekliği kaldır'],
  montageInsgesamt: ['Montage insgesamt (CHF)', 'Toplam montaj (CHF)'],
  montageProFenster: [
    '{preis} pro Fenster. Leer lassen oder 0, wenn selbst montiert wird.',
    'Pencere başına {preis}. Kendisi monte ediyorsa boş bırakın veya 0 yazın.',
  ],
  netzeSumme: ['Netze', 'Sineklikler'],
  montageSumme: ['Montage', 'Montaj'],
  bezeichnungFehlt: [
    'Jedes Netz braucht eine Bezeichnung – sonst weiss später niemand, welches Fenster gemeint ist.',
    'Her sinekliğin bir tanımı olmalı – yoksa sonradan hangi pencere olduğu anlaşılmaz.',
  ],

  /* --- Von Hand erfassen ------------------------------------------------- */
  vonHandErfassen: ['Bestellung von Hand erfassen', 'Elle sipariş girişi'],
  vonHandSatz: [
    'Für alles, was nicht über das Formular kommt. Landet in derselben Liste wie die Bestellungen von der Seite.',
    'Formdan gelmeyen her şey için. Siteden gelen siparişlerle aynı listeye düşer.',
  ],
  art: ['Art', 'Tür'],
  kamUeber: ['Kam über', 'Nereden geldi'],
  name: ['Name', 'İsim'],
  telefon: ['Telefon', 'Telefon'],
  email: ['E-Mail', 'E-posta'],
  strasse: ['Strasse', 'Sokak'],
  plz: ['PLZ', 'Posta kodu'],
  ort: ['Ort', 'Yer'],
  bemerkungKundschaft: ['Bemerkung der Kundschaft', 'Müşterinin notu'],
  montageDurchUns: ['Montage durch uns', 'Montaj bizden'],
  fehltNameRueckweg: [
    'Es fehlt der Name und ein Rückweg – E-Mail oder Telefonnummer, eines von beidem genügt.',
    'İsim ve bir ulaşım yolu eksik – e-posta veya telefon, biri yeterli.',
  ],
  bestellungAnlegen: ['Bestellung anlegen', 'Siparişi oluştur'],

  /* --- Talon an Bora: Preisanfrage oder Bestellung ----------------------- */
  preisanfrageAnzeigen: ['Preisanfrage an Lieferanten anzeigen', 'Tedarikçiye fiyat talebini göster'],
  bestelltalonAnzeigen: ['Bestelltalon anzeigen', 'Sipariş fişini göster'],
  bestelltalonPaket: ['Bestelltalon für das Paket anzeigen', 'Paketin sipariş fişini göster'],
  entwurfBalken: ['ENTWURF – noch nicht verschickt', 'TASLAK – henüz gönderilmedi'],
  terminFuersBlatt: ['Liefertermin (auf dem Blatt)', 'Teslim tarihi (belgede)'],
  bemerkungFuersBlatt: ['Bemerkung an den Produzenten (auf dem Blatt)', 'Üreticiye not (belgede)'],
  auftraegeAufDemBlatt: ['Aufträge auf diesem Blatt', 'Bu belgedeki siparişler'],

  /* --- Bei Bora: bestellt, unterwegs, Paket ------------------------------- */
  bestelltBeiBora: ['Beim Lieferanten bestellt', 'Tedarikçiye sipariş verildi'],
  unterwegs: ['Unterwegs', 'Yolda'],
  unterwegsPaket: ['Unterwegs – ganzes Paket', 'Yolda – tüm paket'],
  sendungsnummer: ['Sendungsnummer (freiwillig)', 'Gönderi numarası (isteğe bağlı)'],
  sendungsnummerPaket: [
    'Sendungsnummer – gilt für das ganze Paket',
    'Gönderi numarası – tüm paket için geçerli',
  ],
  knopfAngekommen: ['Angekommen – ausliefern', 'Geldi – teslim et'],
  paketMarke: ['Paket', 'Paket'],
  fuerPaket: ['zum Paket', 'pakete'],
  /*
   * HIER STAND "das noch nicht bei Bora ist". Das galt, solange sich ein
   * Paket in der Fertigung nicht mehr erweitern liess - seit das geht, waere
   * es eine falsche Auskunft an der Stelle, an der entschieden wird.
   */
  paketSatz: [
    'Ein neues Paket, oder dazu in ein bestehendes. Danach geht der gemeinsame Bestelltalon auf.',
    'Yeni bir paket ya da mevcut bir pakete ekleme. Ardından ortak sipariş fişi açılır.',
  ],
  paketZiel: ['Wohin', 'Nereye'],
  paketNeu: ['Neues Paket', 'Yeni paket'],
  paketNeuAnlegen: ['Neues Paket anlegen', 'Yeni paket oluştur'],
  paketDazu: ['Zu {paket} hinzufügen', '{paket} paketine ekle'],
  paketMitAnzahl: ['{paket} · {n} bisher', '{paket} · şu ana kadar {n}'],
  paketZielWeg: [
    'Dieses Paket ist inzwischen bei Bora – ihm lässt sich nichts mehr hinzufügen. Bitte neu wählen.',
    'Bu paket artık Bora’da – ona bir şey eklenemez. Lütfen yeniden seçin.',
  ],
  paketAufloesen: ['Aus dem Paket nehmen', 'Paketten çıkar'],
  paketInhalt: [
    '{auftraege} {auftragWort} · {netze} {netzWort}',
    '{auftraege} {auftragWort} · {netze} {netzWort}',
  ],
  paketZugeklapptSatz: [
    'Aufklappen, um die einzelnen Bestellungen zu bearbeiten.',
    'Tek tek siparişleri düzenlemek için açın.',
  ],
  imPaketMit: ['im Paket mit', 'paketinde, birlikte'],

  /* --- Dokument-Steuerung ------------------------------------------------ */
  deutschNurPruefen: ['Deutsch (nur zum Prüfen)', 'Almanca (sadece kontrol için)'],
  druckenAlsPdf: ['Drucken / als PDF sichern', 'Yazdır / PDF olarak kaydet'],
  zurueckZurLieferung: ['Zurück zur Liste', 'Listeye dön'],
  auftragKannNichtRaus: [
    'So kann der Auftrag nicht raus – es fehlen Angaben:',
    'Sipariş bu haliyle gönderilemez – eksik bilgiler var:',
  ],
  angabenImNetzEditor: [
    'Die Angaben stehen im Netz-Editor der jeweiligen Bestellung. Danach hier nochmals aufrufen.',
    'Bilgiler ilgili siparişin sineklik düzenleyicisinde. Sonra buraya tekrar gelin.',
  ],
  bemerkungAnProduzenten: ['Bemerkung an den Produzenten (freiwillig)', 'Üreticiye not (isteğe bağlı)'],

  /* --- Testumgebung ------------------------------------------------------- */
  demoTitel: ['Testumgebung', 'Test ortamı'],
  demoSatz: [
    'Beispieldaten zum Durchklicken. Keine Anmeldung, keine echten Bestellungen – die Produktivdaten liegen in einer anderen Tabelle und werden hier nicht angefasst.',
    'Denemek için örnek veriler. Giriş yok, gerçek sipariş yok – canlı veriler başka bir tabloda ve buradan hiç dokunulmuyor.',
  ],
  demoZuruecksetzen: ['Beispieldaten zurücksetzen', 'Örnek verileri sıfırla'],

  /* --- Bereich "Zahlen" --------------------------------------------------- */
  /*
   * EIN SCHALTER FUER BEIDE BEREICHE. Die Wahl steht im Adminbereich und
   * gilt hier mit: Wer dort auf TR stellt, bekommt auch die Zahlen auf
   * Tuerkisch. Ein zweiter Schalter waere eine zweite Stelle, an der die
   * beiden Bereiche auseinanderlaufen koennen.
   *
   * Betraege bleiben in Schweizer Schreibweise – siehe oben.
   */
  zahlenTitel: ['Finanzen', 'Finans'],
  zurueck: ['Zurück', 'Geri'],
  zahlenDemo: [
    'Testumgebung – Beispieldaten, keine Anmeldung nötig.',
    'Test ortamı – örnek veriler, giriş gerekmiyor.',
  ],

  richtpreiseNeuRechnen: ['Richtpreis neu rechnen', 'Yaklaşık fiyatı yeniden hesapla'],
  richtpreiseNeuAktiv: [
    'Beim Speichern wird der Richtpreis durch die Rechnung von heute ersetzt. Für Aufträge, bei denen die Kundschaft nie eine Zahl gesehen hat.',
    'Kaydederken yaklaşık fiyat bugünkü hesapla değiştirilir. Müşterinin hiç fiyat görmediği siparişler içindir.',
  ],
  richtpreiseAbweichendSatz: [
    '{n} Netze tragen einen Richtpreis, der nicht dem entspricht, was der Rechner heute sagt. Bei von Hand erfassten Aufträgen ist das der getippte Preis – dann vergleicht er sich mit sich selbst.',
    '{n} sineklikte, bugünkü hesapla örtüşmeyen bir yaklaşık fiyat var. Elle girilen siparişlerde bu, yazılan fiyatın kendisidir – yani kendisiyle karşılaştırılır.',
  ],
  netzart: ['Gewebe', 'Dokuma'],
  altwert: ['(alt)', '(eski)'],
  kostenErfassen: ['Kosten erfassen', 'Maliyetleri gir'],
  kontaktBearbeiten: ['Kontaktdaten bearbeiten', 'İletişim bilgilerini düzenle'],
  kontaktName: ['Name', 'Ad'],
  kontaktEmail: ['E-Mail', 'E-posta'],
  kontaktTelefon: ['Telefon', 'Telefon'],
  kontaktStrasse: ['Strasse und Nr.', 'Sokak ve no.'],
  kontaktPlz: ['PLZ', 'Posta kodu'],
  kontaktOrt: ['Ort', 'Yer'],
  kontaktOhneName: [
    'Ohne Namen lässt sich der Auftrag niemandem zuordnen.',
    'Ad olmadan sipariş kimseye bağlanamaz.',
  ],
  kontaktOhneRueckweg: [
    'E-Mail oder Telefon muss bleiben – sonst gibt es keinen Rückweg zur Kundschaft.',
    'E-posta veya telefon kalmalı – yoksa müşteriye ulaşmanın yolu kalmaz.',
  ],
  quittungAnzeigen: ['Quittung erstellen', 'Makbuz oluştur'],
  quittungSatz: [
    'Beleg über den bezahlten Betrag – als PDF zum Mitgeben oder Senden.',
    'Ödenen tutarın belgesi – yanında vermek veya göndermek için PDF.',
  ],
  bewertungTitel: ['Bewertung erbitten', 'Değerlendirme iste'],
  bewertungSatz: [
    'Montiert und bezahlt – jetzt ist der Moment. Später erinnert sich niemand mehr.',
    'Montaj bitti, ödeme geldi – tam zamanı. Sonra kimse hatırlamıyor.',
  ],
  bewertungKopieren: ['Link kopieren', 'Bağlantıyı kopyala'],
  bewertungKopiert: ['Kopiert', 'Kopyalandı'],
  bewertungWhatsapp: ['Per WhatsApp fragen', "WhatsApp'tan iste"],
  knopfPreisAendern: ['Preis ändern', 'Fiyatı değiştir'],
  preisAenderbarSatz: [
    'Solange nicht bezahlt ist, lässt sich der Preis ändern – Mangel, Goodwill, Zusatzmaterial.',
    'Ödeme yapılmadığı sürece fiyat değiştirilebilir – kusur, jest, ek malzeme.',
  ],
  preisGesperrtSatz: [
    'Bezahlt – der Preis steht und lässt sich hier nicht mehr ändern.',
    'Ödendi – fiyat kesinleşti, burada değiştirilemez.',
  ],
  paketBeiBora: ['in der Fertigung', 'üretimde'],
  paketNachtragSatz: [
    'Dieses Paket ist bei Bora. Ein Nachzügler braucht seine Zusage – und einen eigenen Talon, damit sie nicht zwei Listen für eine Sendung haben.',
    'Bu paket Bora’da. Sonradan eklenen için onayı gerekir – ve tek sevkiyata iki liste düşmesin diye ayrı bir fiş.',
  ],
  zTotalErloes: ['Total Erlös', 'Toplam gelir'],
  zTotalErloesSatz: [
    'alle festen Aufträge zum Verkaufspreis – ab der Zusage der Kundschaft',
    'müşteri onayından itibaren tüm kesin siparişler, satış fiyatıyla',
  ],
  zCashed: ['Cashed', 'Tahsil edildi'],
  zCashedHilfe: [
    'Geliefert und bezahlt – das Geld ist auf dem Konto.',
    'Teslim edildi ve ödendi – para hesapta.',
  ],
  zDebit: ['Debit', 'Alacak'],
  zDebitHilfe: [
    'Geliefert, aber noch nicht bezahlt – die Debitoren.',
    'Teslim edildi ama henüz ödenmedi – alacaklar.',
  ],
  zInArbeit: ['In Arbeit', 'İşlemde'],
  zInArbeitHilfe: [
    'Zugesagt und noch nicht ausgeliefert: bereit zum Bestellen oder beim Lieferanten.',
    'Onaylandı ama henüz teslim edilmedi: siparişe hazır veya tedarikçide.',
  ],

  zBetriebsergebnis: ['Betriebsergebnis', 'Faaliyet sonucu'],
  zBetriebsergebnisSatz: [
    'Erlöse aller festen Aufträge minus Waren- und Betriebskosten',
    'tüm kesin siparişlerin geliri eksi mal ve işletme giderleri',
  ],
  zRentabilitaet: ['Rentabilität', 'Kârlılık'],
  zErgebnisReal: ['Betriebsergebnis real', 'Faaliyet sonucu, gerçek'],
  zErgebnisRealSatz: [
    'nur was geflossen ist: einkassiert gegen bezahlte Rechnungen',
    'yalnızca gerçekleşen akış: tahsil edilen karşısında ödenen faturalar',
  ],

  zTotalKosten: ['Total Kosten', 'Toplam maliyet'],
  zWare: ['Ware', 'Mal'],
  zBetrieb: ['Betrieb', 'İşletme'],
  zBezahlt: ['Bezahlt', 'Ödendi'],
  zBezahltHilfe: ['Schon geflossen.', 'Çoktan ödendi.'],
  zCredit: ['Credit', 'Borç'],
  zCreditHilfe: [
    'Noch offen – das schulden wir Bora oder uns selbst. Bezahlt und Credit ergeben zusammen die Total Kosten.',
    'Henüz açık – Bora’ya veya kendimize borçluyuz. Ödendi ve borç birlikte toplam maliyeti verir.',
  ],
  zOhneBeleg: ['Ohne Beleg', 'Belgesiz'],
  zOhneBelegHilfe: [
    'Kein erfasster Posten dahinter, der Betrag kommt aus der Formel oder aus einer alten Lieferrunde. Steckt in Credit mit drin – keine dritte Summe.',
    'Arkasında kayıtlı kalem yok; tutar formülden veya eski bir sevkiyattan geliyor. Borç içinde yer alır – üçüncü bir toplam değil.',
  ],

  zFunnel: ['Funnel', 'Funnel'],
  zFunnelSatz: [
    '{n} Anfragen · {m} Netze, noch nicht zugesagt',
    '{n} talep · {m} sineklik, henüz onaylanmadı',
  ],

  zAuftraegeIst: ['Aufträge – IST', 'Siparişler – GERÇEK'],
  zJahrBisHeute: ['Jahr bis heute', 'Yıl başından bugüne'],
  zTotal: ['Total', 'Toplam'],
  zAbschnitt: ['Abschnitt', 'Dönem'],
  zAbschnittJahr: ['{jahr} bis heute', '{jahr} başından bugüne'],
  zAbschnittTotal: ['Total, alles bisher', 'Toplam, şimdiye kadar hepsi'],
  zAuftraege: ['Aufträge', 'Siparişler'],
  zErloes: ['Erlös', 'Gelir'],
  zEinkassiert: ['einkassiert', 'tahsil edildi'],
  zOffen: ['offen', 'açık'],
  zWarenkosten: ['Warenkosten', 'Mal maliyeti'],
  zBetriebskosten: ['Betriebskosten', 'İşletme giderleri'],
  zErgebnis: ['Ergebnis', 'Sonuç'],
  zKeineAuftraege: ['Noch keine festen Aufträge.', 'Henüz kesin sipariş yok.'],
  zIstSatz: [
    'Hier stehen alle festen Aufträge – ab dem Moment, in dem die Kundschaft zugesagt hat. Der Erlös zählt im Monat der Auslieferung, bei noch nicht Geliefertem im Monat der Zusage. Die drei Spalten danach sagen, wie weit jeder ist, und ergeben zusammen wieder den Erlös: einkassiert ist auf dem Konto, offen sind die Debitoren (geliefert, noch nicht bezahlt), in Arbeit ist zugesagt und noch nicht geliefert. Wo noch keine Kosten erfasst sind, rechnet die Formel – welche Aufträge das sind, steht weiter unten bei „Pro Auftrag“.',
    'Burada tüm kesin siparişler var – müşterinin onay verdiği andan itibaren. Gelir teslim ayında sayılır, henüz teslim edilmemişse onay ayında. Sonraki üç sütun her birinin nerede olduğunu söyler ve toplamları yine geliri verir: tahsil edilen hesapta, açık olanlar alacaklar (teslim edildi, ödenmedi), işlemde olan onaylandı ama teslim edilmedi. Maliyet henüz girilmemişse formül hesaplar – hangi siparişler olduğu aşağıda „Sipariş başına“ bölümünde görülür.',
  ],

  zFunnelTitel: ['Funnel – Forecast', 'Funnel – Forecast'],
  zStand: ['Stand', 'Durum'],
  zAnfragen: ['Anfragen', 'Talepler'],
  zErloesErwartet: ['Erlös erwartet', 'Beklenen gelir'],
  zKostenErwartet: ['Kosten erwartet', 'Beklenen maliyet'],
  zMargeErwartet: ['Marge erwartet', 'Beklenen marj'],
  zZusammen: ['Zusammen', 'Toplam'],
  zKeineAnfragen: ['Keine offenen Anfragen.', 'Açık talep yok.'],
  zFunnelHinweis: [
    'Alles vor der Zusage: von der frischen Anfrage bis zum Warten auf das Ja. Geordnet nach Nähe und nicht nach Monat – wann daraus etwas wird, und ob überhaupt, weiss heute niemand. Die Preise sind Vorschläge, die Kosten durchwegs aus der Formel gerechnet. Nichts davon ist Ertrag, und deshalb geht diese Tabelle nie in eine Summe mit den Aufträgen ein.',
    'Onaydan önceki her şey: yeni talepten „evet“i beklemeye kadar. Aya göre değil, yakınlığa göre sıralı – ne zaman ve hiç olup olmayacağını bugün kimse bilmiyor. Fiyatlar öneri, maliyetler tamamen formülle hesaplanmış. Hiçbiri gelir değildir, bu yüzden bu tablo siparişlerle asla toplanmaz.',
  ],

  zProAuftrag: ['Pro Auftrag', 'Sipariş başına'],
  zProAuftragSatz: [
    'Diese Sicht rechnet, sie verwaltet nicht. Soll ein Auftrag nicht mitzählen, gehört er im Adminbereich abgesagt – dann fällt er hier von selbst heraus.',
    'Bu görünüm hesaplar, yönetmez. Bir sipariş sayılmasın isteniyorsa yönetim bölümünde iptal edilir – o zaman burada kendiliğinden düşer.',
  ],
  zAuftrag: ['Auftrag', 'Sipariş'],
  zKosten: ['Kosten', 'Maliyet'],
  zMarge: ['Marge', 'Marj'],
  zGeschaetzt: ['geschätzt', 'tahmini'],
  zBearbeiten: ['bearbeiten', 'düzenle'],
  zSchliessen: ['schliessen', 'kapat'],
  zStandEinkassiert: ['einkassiert', 'tahsil edildi'],
  zStandOffen: ['offen', 'açık'],
  zStandErwartet: ['erwartet', 'bekleniyor'],
  zStandNichtGerechnet: ['nicht gerechnet', 'hesaba katılmadı'],

  zProSendung: ['Pro Sendung', 'Sevkiyat başına'],
  zJeNetz: ['je Netz', 'sineklik başına'],

  zSchuldetUns: ['Wer uns was schuldet', 'Bize kim ne borçlu'],
  zSchuldenWir: ['Wem wir was schulden', 'Kime ne borçluyuz'],
  zNichtsOffen: ['Nichts offen.', 'Açık bir şey yok.'],
  zGeliefert: ['Geliefert', 'Teslim'],
  zWer: ['Wer', 'Kim'],
  zPosten: ['Posten', 'Kalem'],
  zBetrag: ['Betrag', 'Tutar'],

  zAbrechnung: ['Abrechnung', 'Hesaplaşma'],
  /*
   * NICHT MEHR "EINKASSIERT". Die Abrechnung nimmt alle festen Auftraege,
   * nicht nur die bezahlten - sonst zeigte sie auf der echten Datenlage
   * nichts an. Die Namen sind mitgewandert.
   */
  zEinkassiertWare: ['Erlös aus der Ware', 'Maldan gelen'],
  zEinkassiertMontage: [
    'Erlös aus Montage und Anfahrt',
    'Montaj ve yoldan gelen',
  ],
  zWarenkostenDieser: ['Warenkosten dieser Aufträge', 'Bu siparişlerin mal maliyeti'],
  zTopfWare: ['Topf Ware', 'Mal havuzu'],
  zTopfMontage: ['Topf Montage und Anfahrt', 'Montaj ve yol havuzu'],
  zNichtsZuVerteilen: [
    'Noch nichts zu verteilen. Die offenen Kosten sind grösser als der Erlös – ein Topf im Minus wird nicht ausgeschüttet.',
    'Dağıtılacak bir şey yok. Açık maliyetler gelirden büyük – eksideki havuz dağıtılmaz.',
  ],
  zZuerstZurueck: [
    'Zuerst gehen {betrag} an die zurück, die sie ausgelegt haben – siehe „Wem wir was schulden“.',
    'Önce {betrag} tutarı, parayı yatıranlara geri gider – bkz. „Kime ne borçluyuz“.',
  ],
  zVerteilungSatz: [
    'Die Ware geht 20 / 40 / 40 an Bora, Ufuk und Deniz, Montage und Anfahrt zur Hälfte an Ufuk und Deniz. Kurs {kurs} CHF/EUR, Einfuhrsteuer {steuer} % auf dem Warenwert.',
    'Mal 20 / 40 / 40 oranında Bora, Ufuk ve Deniz’e; montaj ve yol yarı yarıya Ufuk ve Deniz’e. Kur {kurs} CHF/EUR, ithalat vergisi mal değeri üzerinden %{steuer}.',
  ],

  /* --- Kosteneditor und Betriebskosten ------------------------------------ */
  zPostenSpalte: ['Posten', 'Kalem'],
  zAusgelegtVon: ['Ausgelegt von', 'Ödeyen'],
  zZurueckbezahlt: ['Zurückbezahlt', 'Geri ödendi'],
  zWofuer: ['Wofür?', 'Ne için?'],
  zWeg: ['weg', 'sil'],
  zWeitereKosten: ['Weitere Kosten', 'Başka maliyet'],
  zKostenSpeichern: ['Kosten speichern', 'Maliyeti kaydet'],
  zWirdGespeichert: ['Wird gespeichert …', 'Kaydediliyor …'],
  zSpeichernSchiefgelaufen: [
    'Das Speichern ging schief.',
    'Kaydetme başarısız oldu.',
  ],
  zKostenZusammenzug: [
    'Kosten {kosten} · Erlös {erloes} · Marge {marge}',
    'Maliyet {kosten} · Gelir {erloes} · Marj {marge}',
  ],
  zHerstellung: ['Herstellung Netze', 'Sineklik üretimi'],
  zLieferkosten: ['Lieferkosten', 'Nakliye'],
  zEinfuhrsteuer: ['Einfuhrsteuer', 'İthalat vergisi'],
  /*
   * "Kargo" ist das Wort, das auf Boras Rechnung steht - auf Tuerkisch wie
   * auf Deutsch. Fracht und Einfuhrsteuer stehen dort zusammen, und darum
   * stehen sie hier auch zusammen.
   */
  zKargoMwst: ['Kargo & MWST', 'Kargo & KDV'],

  zBetriebskostenTitel: ['Betriebsausgaben', 'İşletme giderleri'],
  /*
   * NICHT MEHR NUR "NETZKOSTEN": Seit die Montage Aufwand ist, steht sie in
   * derselben Tabelle. Ein Titel, der nur die Netze nennt, waere falsch.
   */
  zNetzkosten: ['Kosten aus den festen Aufträgen', 'Kesin siparişlerden doğan maliyetler'],
  zNetzkostenSatz: [
    'Automatisch gerechnet aus {n} festen Aufträgen, ab der Zusage der Kundschaft – nichts davon wird hier erfasst.',
    'Müşteri onayından itibaren {n} kesin siparişten otomatik hesaplandı – burada hiçbiri elle girilmez.',
  ],
  zDavonOffen: ['davon offen', 'bunun açık kısmı'],
  zManuell: [
    'Von Hand erfasst wird nur, was zu keinem Auftrag gehört: Marketing, Infrastruktur, Material, Fahrten.',
    'Elle yalnızca hiçbir siparişe ait olmayanlar girilir: pazarlama, altyapı, malzeme, yol.',
  ],
  zNetzeUndAuftraege: ['Netze und Aufträge', 'Sineklik ve sipariş'],
  zNetzeUndAuftraegeSatz: [
    'Netze aus {auftraege} Aufträgen und Anfragen zusammen',
    'Toplam {auftraege} sipariş ve talepten gelen sineklikler',
  ],
  zNetzeSpalte: ['Netze', 'Sineklik'],
  zFest: ['Fest', 'Kesin'],
  zStueckSatz: ['{a} Aufträge · {n} Netze', '{a} sipariş · {n} sineklik'],
  zStueckSatzFunnel: ['{a} Anfragen · {n} Netze', '{a} talep · {n} sineklik'],
  zBezahltFrage: ['bezahlt', 'ödendi'],
  zAusgeglichen: ['ausgeglichen', 'kapatıldı'],
  zGerechnet: ['nicht erfasst', 'kayıtlı değil'],
  zRueckzahlung: ['Rückzahlung', 'Geri ödeme'],
  zAnteil: ['Anteil', 'Pay'],
  zZusammenSpalte: ['Zusammen', 'Toplam'],
  zMontageSchuld: ['Montage und Anfahrt', 'Montaj ve yol'],
  zUeberdeckung: [
    'Achtung: Es gehen {fehlt} mehr hinaus, als hereingekommen ist. Es sind Posten gewählt, deren Aufträge noch nicht bezahlt sind – das Geld dafür ist noch nicht da.',
    'Dikkat: Gelenden {fehlt} daha fazlası çıkıyor. Siparişleri henüz ödenmemiş kalemler seçili – o para daha gelmedi.',
  ],
  zMontageSchuldSatz: [
    'Montage und Anfahrt sind Aufwand zum Ansatz je Netz und werden hälftig geteilt – auch wenn ihr selbst montiert.',
    'Montaj ve yol, sineklik başına orana göre bir giderdir ve yarı yarıya paylaşılır – montajı siz yapsanız da.',
  ],
  zEinnahmen: ['Eingegangen, noch nicht abgerechnet', 'Tahsil edildi, henüz hesaplaşılmadı'],
  zEinnahmenSatz: [
    'Aufträge, deren Geld da ist und die in keiner Abrechnung stehen. Hier wird ausgewählt, was verteilt werden soll.',
    'Parası gelmiş ve hiçbir hesaplaşmada yer almayan siparişler. Dağıtılacak olan burada seçilir.',
  ],
  zNichtsEinzunehmen: [
    'Nichts Offenes. Sobald ein Auftrag bezahlt ist, steht er hier.',
    'Açık bir şey yok. Bir sipariş ödendiğinde burada görünür.',
  ],
  zAuswaehlen: ['abrechnen?', 'hesaplaşsın mı?'],
  zBleibt: ['bleibt', 'kalan'],
  zAusgeglichenTitel: ['Bereits ausgeglichen', 'Zaten kapatıldı'],
  zAusgeglichenSatz: [
    'Was als zurückbezahlt gilt und darum oben nicht mehr steht. Stimmt ein Haken nicht – etwa weil er aus der Zeit stammt, als er sofort schrieb –, nimm ihn hier zurück.',
    'Geri ödenmiş sayılan ve bu yüzden yukarıda görünmeyenler. Bir işaret doğru değilse – örneğin hemen yazdığı dönemden kalmışsa – buradan geri al.',
  ],
  zWiederOeffnen: ['bezahlt?', 'ödendi mi?'],
  zInAbrechnung: ['in {nummer}', '{nummer} içinde'],
  zAusgeglichenLeer: ['Nichts als ausgeglichen markiert.', 'Kapatılmış olarak işaretlenmiş bir şey yok.'],
  zAnzeigen: ['anzeigen', 'göster'],
  zAusblenden: ['ausblenden', 'gizle'],
  zProAuftragSatz2: [
    'Ein Auftrag wird immer ganz abgerechnet: Seine Netzkosten, Kargo und Montage gehen mit.',
    'Bir sipariş her zaman bütün olarak hesaplanır: sineklik maliyeti, kargo ve montaj birlikte gider.',
  ],
  zWeitereAusgaben: ['Weitere Kosten und Auslagen', 'Diğer masraflar'],
  zWeitereKostenSatz: [
    'Werbung, Hosting, Material – sie gehören zu keinem Auftrag und fahren deshalb nie von selbst mit. Was hier angekreuzt ist, kommt in denselben Abrechnungslauf und wird mit ausgeglichen.',
    'Reklam, hosting, malzeme – hiçbir siparişe ait değiller, bu yüzden kendiliğinden eklenmezler. Burada işaretlenen aynı hesaplaşmaya girer ve birlikte ödenir.',
  ],
  zKeineWeiterenKosten: [
    'Keine offenen Auslagen. Neue trägst du oben unter „Betriebskosten“ ein.',
    'Açık masraf yok. Yenisini yukarıda „İşletme giderleri“ altına girersin.',
  ],
  zAusgeblendet: [
    '{n} erledigte Posten sind ausgeblendet – zurückbezahlt oder abgerechnet.',
    '{n} tamamlanmış kalem gizli – geri ödendi ya da hesaplaşması yapıldı.',
  ],
  zAusgeblendetEine: [
    'Ein erledigter Posten ist ausgeblendet – zurückbezahlt oder abgerechnet.',
    'Tamamlanmış bir kalem gizli – geri ödendi ya da hesaplaşması yapıldı.',
  ],
  zErledigteZeigen: ['Anzeigen', 'Göster'],
  zErledigteVerbergen: ['Wieder ausblenden', 'Tekrar gizle'],
  zAbgerechnetFest: [
    'In einer abgeschlossenen Abrechnung – der Beleg sagt, wann und an wen.',
    'Tamamlanmış bir hesaplaşmada – belge ne zaman ve kime ödendiğini söylüyor.',
  ],
  zAbrechnenKnopf: ['Abrechnen', 'Hesaplaşmayı başlat'],
  /*
   * "1 Auftraege und 3 Auslagen" stand hier - zweimal falsch. Die Mehrzahl
   * stimmte bei eins nicht, und was gezaehlt wird, sind nicht Auslagen,
   * sondern alle Kostenposten des Entwurfs: Die Netze, das Kargo und die
   * Montage der gewaehlten Auftraege fahren ja mit.
   */
  zAbrechnenSatz: [
    'Gewählt: {a}, dazu {p}. Daraus wird ein Entwurf, den du vor dem Abschliessen prüfen kannst.',
    'Seçildi: {a}, ayrıca {p}. Bundan, kapatmadan önce kontrol edebileceğin bir taslak oluşur.',
  ],
  zAuftragZahl: ['{n} Auftrag', '{n} sipariş'],
  zAuftraegeZahl: ['{n} Aufträge', '{n} sipariş'],
  zPostenZahl: ['{n} Kostenposten', '{n} maliyet kalemi'],
  /*
   * "Waehle OBEN aus" stand hier, und das stimmte, solange die Kaestchen
   * fuer Auslagen allein im Block darueber standen. Seit beide Listen in
   * der Abrechnung selbst stehen, schickt das Wort jemanden auf die Suche
   * an die falsche Stelle.
   */
  zAbrechnungLeer: [
    'Noch nichts gewählt. Kreuze Aufträge oder weitere Kosten an und klicke auf „Abrechnen“.',
    'Henüz bir şey seçilmedi. Sipariş veya diğer masrafları işaretle, sonra „Hesaplaşmayı başlat“a bas.',
  ],
  zEntwurf: ['Entwurf', 'Taslak'],
  zEntwurfSatz: [
    'Noch nicht abgeschlossen. Prüfe die Zahlen – „Erledigt“ friert sie ein, schreibt die Auslagen auf zurückbezahlt und nimmt die Aufträge aus der Liste oben.',
    'Henüz kapatılmadı. Rakamları kontrol et – „Tamamlandı“ onları dondurur, masrafları geri ödendi olarak işaretler ve siparişleri yukarıdaki listeden çıkarır.',
  ],
  zErledigtKnopf: ['Erledigt', 'Tamamlandı'],
  zVerwerfenKnopf: ['Entwurf verwerfen', 'Taslağı sil'],
  zWirdAbgeschlossen: ['Wird abgeschlossen …', 'Kapatılıyor …'],
  zHistorie: ['Frühere Abrechnungen', 'Önceki hesaplaşmalar'],
  zHistorieLeer: ['Noch keine abgeschlossene Abrechnung.', 'Henüz tamamlanmış hesaplaşma yok.'],
  zHistorieSatz: [
    'Abgeschlossen und unveränderlich. Die Zahlen sind die von damals – auch wenn ein Preis seither geändert wurde.',
    'Tamamlandı ve değiştirilemez. Rakamlar o günkülerdir – bir fiyat o zamandan beri değişmiş olsa bile.',
  ],
  zAufklappen: ['Details', 'Ayrıntılar'],
  zZuklappen: ['schliessen', 'kapat'],
  zAbrechnungAm: ['abgerechnet am', 'hesaplaşma tarihi'],
  zAuftraegeDarin: ['Aufträge', 'Siparişler'],
  /*
   * NICHT "AUSLAGEN". Das meiste darin sind Netzkosten aus den Auftraegen;
   * Auslagen im engeren Sinn sind nur die Betriebskosten. Wer "16 Auslagen"
   * liest, sucht sechzehn Quittungen.
   */
  zKostenDarin: ['Kosten und Auslagen', 'Maliyet ve masraflar'],
  zNotizFeld: ['Notiz zur Abrechnung', 'Hesaplaşma notu'],
  zAbrechnungSatz: [
    'Stand heute: Alle festen Aufträge sind verrechnet, alle offenen Auslagen zurückbezahlt. Was jemand schon ausgeglichen hat, steht nicht mehr darin – darum die Häkchen oben.',
    'Bugün itibarıyla: tüm kesin siparişler hesaplanmış, açık masraflar geri ödenmiş sayılır. Daha önce kapatılanlar burada görünmez – yukarıdaki işaretler bunun içindir.',
  ],
  zBetriebskostenSatz: [
    '{n} offen, zusammen {summe}. Sie gehen mit der nächsten Abrechnung zurück.',
    '{n} açık, toplam {summe}. Bir sonraki hesaplaşmada geri ödenir.',
  ],
  zDatum: ['Datum', 'Tarih'],
  zKategorie: ['Kategorie', 'Kategori'],
  zEintragen: ['Eintragen', 'Kaydet'],
  zLoeschen: ['löschen', 'sil'],
  zMarketing: ['Marketing', 'Pazarlama'],
  zInfrastruktur: ['Infrastruktur', 'Altyapı'],
  zMaterial: ['Material', 'Malzeme'],
  zWerkzeug: ['Werkzeug', 'Alet'],
  zFahrten: ['Fahrten', 'Yol'],
  zSonstiges: ['Sonstiges', 'Diğer'],
  zDatenFehler: [
    'Die Daten liessen sich nicht laden.',
    'Veriler yüklenemedi.',
  ],
  zAnmeldungFehler: ['Die Anmeldung ging schief.', 'Giriş başarısız oldu.'],

  /* --- Finanzen ab 2027 -------------------------------------------------- */
  fAuftraege: ['Aufträge', 'Siparişler'],
  fLaufend: ['Laufend', 'Devam eden'],
  fAbgerechnet: ['Abgerechnet', 'Hesaplaşıldı'],
  fVorZusage: ['Vor Zusage', 'Onay öncesi'],
  fKeine: ['Hier steht gerade nichts.', 'Şu an burada bir şey yok.'],
  fStatus: ['Status', 'Durum'],
  fKostenBezahlt: ['Lieferant bezahlt', 'Tedarikçi ödendi'],
  fAktionen: ['Aktionen', 'İşlemler'],
  fLieferant: ['Lieferant:', 'Tedarikçi:'],
  fTotalKosten: ['Total Kosten', 'Toplam maliyet'],
  fKostenAlle: ['bezahlt', 'ödendi'],
  fKostenTeil: ['teilweise', 'kısmen'],
  fKostenKeine: ['offen', 'açık'],
  fKostenBegleichen: ['Kosten begleichen', 'Masrafları öde'],
  fDetailsBearbeiten: ['Details bearbeiten', 'Detayları düzenle'],
  fNetze: ['Netze', 'Sineklikler'],
  fVersand: ['Versand', 'Kargo'],
  fEinfuhr: ['Einfuhr und Zoll', 'İthalat ve gümrük'],
  fEinfuhrKurz: ['Einfuhr', 'İthalat'],
  fGeschaetzt: ['geschätzt {betrag}', 'tahmini {betrag}'],
  fBezahltVon: ['Bezahlt von', 'Ödeyen'],
  fNichtBezahlt: ['noch nicht bezahlt', 'henüz ödenmedi'],
  fKommentar: ['Kommentar (freiwillig)', 'Not (isteğe bağlı)'],
  fBegleichenSatz: [
    'Was beim Lieferanten bezahlt ist: Person wählen. Wer bezahlt hat, bekommt es beim Abrechnen zurück. Nochmals tippen nimmt es weg.',
    'Tedarikçiye ödenenler için kişiyi seç. Ödeyen kişi hesaplaşmada geri alır. Tekrar dokunmak kaldırır.',
  ],
  fSchonZurueck: ['schon abgerechnet', 'zaten hesaplaşıldı'],
  fAusgeliefert: ['Ausgeliefert', 'Teslim edildi'],
  fAusgeliefertBezahlt: ['Ausgeliefert · bezahlt', 'Teslim edildi · ödendi'],
  fAusgeliefertOffen: ['Ausgeliefert · Zahlung offen', 'Teslim edildi · ödeme bekleniyor'],
  fImEntwurf: ['im Abrechnungs-Entwurf', 'hesaplaşma taslağında'],
  fAbrechnen: ['Abrechnen', 'Hesaplaş'],
  fAbAuftraege: ['Aufträge', 'Siparişler'],
  fAbAusgaben: ['Betriebsausgaben', 'İşletme giderleri'],
  fKostenOffen: ['Kosten noch nicht beglichen', 'Masraflar henüz ödenmedi'],
  fGiltAls: [
    'Mit dem Abrechnen gilt der Auftrag als ausgeliefert, montiert und bezahlt, und sein Status wird so gesetzt.',
    'Hesaplaşma ile sipariş teslim edilmiş, monte edilmiş ve ödenmiş sayılır; durumu buna göre değişir.',
  ],
  fJaSo: ['Ja, so abrechnen', 'Evet, böyle hesaplaş'],
  fNein: ['Nein', 'Hayır'],
  fEinkassiert: ['Einkassiert hat', 'Parayı alan'],
  fKostenAuftraege: ['Kosten Aufträge (Lieferant)', 'Sipariş masrafları (tedarikçi)'],
  fGewinn: ['Gewinn', 'Kâr'],
  fZurueckPlus: ['{zurueck} zurück + {anteil} Gewinn', '{zurueck} iade + {anteil} kâr'],
  fUeberweist: ['{von} überweist {an} {betrag}.', '{von}, {an} kişisine {betrag} gönderir.'],
  fNichtsZuUeberweisen: ['Niemand muss jemandem etwas überweisen.', 'Kimsenin kimseye para göndermesi gerekmiyor.'],
  fAbrechnungErstellen: ['Abrechnung erstellen', 'Hesaplaşma oluştur'],
  fNichtsGewaehlt: ['Nichts angekreuzt.', 'Hiçbir şey seçilmedi.'],
  fEntwurfSatz: [
    'Prüfen, Geld überweisen, dann abschliessen. Danach ist die Abrechnung fest.',
    'Kontrol et, parayı gönder, sonra kapat. Sonrasında hesaplaşma kesinleşir.',
  ],
  fAbschliessen: ['Abschliessen', 'Kapat'],
  fAendern: ['Ändern', 'Değiştir'],
  fFruehere: ['Frühere Abrechnungen ({n})', 'Önceki hesaplaşmalar ({n})'],
  fFruehereZu: ['Frühere ausblenden', 'Öncekileri gizle'],
  fNotiz: ['Notiz', 'Not'],
  fKennzahlen: ['Kennzahlen', 'Göstergeler'],
  fMitBora: ['mit Bora (bis 2026)', 'Bora ile (2026’ya kadar)'],

  /* --- Aufträge ab Dezember 2026: eine Liste, Menü, Dialoge ---------------- */
  aLaufend: ['Laufend', 'Devam eden'],
  aSuchen: ['Suchen: Name, Referenz', 'Ara: isim, referans'],
  aErfassen: ['+ Erfassen', '+ Ekle'],
  aErfassenTitel: ['Auftrag erfassen', 'Sipariş gir'],
  aAuftrag: ['Auftrag', 'Sipariş'],
  aBetrag: ['Betrag CHF', 'Tutar CHF'],
  aNaechsterSchritt: ['Nächster Schritt', 'Sonraki adım'],
  aSeit: ['Seit', 'Süre'],
  aTag: ['{n} Tag', '{n} gün'],
  aTage: ['{n} Tage', '{n} gün'],
  aKeineTreffer: ['Keine Aufträge gefunden.', 'Sipariş bulunamadı.'],
  aNaechstNeu: ['Annehmen oder absagen', 'Kabul et veya iptal et'],
  aNaechstNeuKatalog: ['Prüfen und bestellen', 'Kontrol et ve sipariş ver'],
  aNaechstKlaerung: ['Klären und ausmessen', 'Netleştir ve ölç'],
  aNaechstOfferte: ['Preise festlegen, Offerte senden', 'Fiyatları belirle, teklifi gönder'],
  aNaechstOfferteRaus: ['Offerte senden', 'Teklifi gönder'],
  aNaechstZusage: ['Warten auf Zusage', 'Onay bekleniyor'],
  aNaechstNachfassen: ['Warten auf Zusage – nachfassen', 'Onay bekleniyor – takip et'],
  aNaechstBestellen: ['Beim Lieferanten bestellen', 'Tedarikçiye sipariş ver'],
  aNaechstLieferant: ['Warten auf Lieferung', 'Teslimat bekleniyor'],
  aNaechstUnterwegs: ['Unterwegs', 'Yolda'],
  aNaechstAusliefern: ['Ausliefern und kassieren', 'Teslim et ve tahsil et'],
  aNaechstKassieren: ['Kassieren', 'Tahsil et'],
  aNaechstUebergeben: ['Übergeben', 'Teslim et'],
  aZahlungOffen: ['Onlinezahlung ausstehend', 'Online ödeme bekleniyor'],
  aErledigt: ['Erledigt', 'Tamamlandı'],
  aAbgesagt: ['Abgesagt', 'İptal edildi'],
  aMenueKunde: ['Kunde & Termine', 'Müşteri ve randevular'],
  aMenueNetze: ['Netze & Preise', 'Sineklikler ve fiyatlar'],
  aMenueAblauf: ['Ablauf & Zahlung', 'Süreç ve ödeme'],
  aMenueNotiz: ['Notiz', 'Not'],
  aMenueBewertung: ['Um Bewertung bitten', 'Değerlendirme iste'],
  aTermine: ['Termine', 'Randevular'],
  aBemerkungKunde: ['Bemerkung der Kundschaft', 'Müşterinin notu'],
  aAblaufSatz: [
    'Haken setzt das Datum auf heute. Die Phase ändert sich über «Nächster Schritt» im Menü.',
    'İşaret tarihi bugüne ayarlar. Aşama menüdeki «Sonraki adım» ile değişir.',
  ],
  aAnfrageEingegangen: ['Anfrage eingegangen', 'Talep geldi'],
  aOfferteGesendet: ['Offerte gesendet', 'Teklif gönderildi'],
  aZusageKunde: ['Zusage vom Kunden', 'Müşteri onayı'],
  aAusgeliefert: ['Ausgeliefert / montiert', 'Teslim edildi / monte edildi'],
  aKundeBezahlt: ['Kunde hat bezahlt', 'Müşteri ödedi'],
  aOnlineBezahlt: ['Online bezahlt: {betrag} am {datum}', 'Online ödendi: {betrag}, {datum}'],
  aGespeichert: ['Gespeichert', 'Kaydedildi'],
  aAbmelden: ['Abmelden', 'Çıkış yap'],
} as const satisfies Record<string, Paar>

export type AdminTexte = { [K in keyof typeof PAARE]: string }

export function texteFuer(sprache: AdminSprache): AdminTexte {
  const stelle = sprache === 'tuerkisch' ? 1 : 0
  const raus: Record<string, string> = {}
  for (const [schluessel, paar] of Object.entries(PAARE)) raus[schluessel] = paar[stelle]
  return raus as AdminTexte
}

/** Setzt Platzhalter wie {n} ein. */
export function fuelle(vorlage: string, werte: Record<string, string | number>): string {
  return vorlage.replace(/\{(\w+)\}/g, (ganz, name) => String(werte[name] ?? ganz))
}

export const SPRACH_SPEICHER = 'pf:adminsprache'

export interface SprachRahmenWert {
  sprache: AdminSprache
  setzeSprache: (s: AdminSprache) => void
  t: AdminTexte
  /** Sprachkennung für Datumsangaben. */
  ort: string
}

export const SprachKontext = createContext<SprachRahmenWert | null>(null)

export function useSprache(): SprachRahmenWert {
  const rahmen = useContext(SprachKontext)
  if (!rahmen) throw new Error('useSprache braucht den SprachRahmen darum herum.')
  return rahmen
}

