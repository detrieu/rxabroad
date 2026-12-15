# Country brief: general medicine allowances for Türkiye, Morocco and Ethiopia

Researched 2026-12-15. This brief collects sources for the Rx default and OTC default rows of Türkiye (TR), Morocco (MA) and Ethiopia (ET) in `research/carry-rules-rulings.md`. The controlled rules for these countries are already on the site and were not re-researched. It records what each source says. Nothing here is ruled, and nothing has been entered into the data.

Sources are rated as follows:
- **Official:** the relevant passage was read in a government or regulator document.
- **Official, summary:** a regulator's own web page summarising the rule. The underlying regulation was not read.
- **Secondary:** a foreign government, a travel guide, an airline, a law firm, a law mirror or the press. Use these for leads only.

All pages were read on 2026-12-15. Open points are numbered per country.

---

## Türkiye (TR)

Customs (Ministry of Trade, Ticaret Bakanlığı) sets the passenger allowance under Customs Law 4458, art. 167 and the Council of Ministers decision 2009/15481, Annex 9 (Ek-9). The health regulator (TİTCK) runs a separate route for medicines not licensed in Türkiye.

### Carry rules

| Item | Rule | Source |
|---|---|---|
| Rx default | "Ülkemize gelen yolcuların beraberlerinde ya da gelişlerinden bir ay önce veya üç ay sonraki süreler içerisinde Kararın ekinde yer alan Ek-9'daki liste kapsamı şahsi tedavide kullanılmak üzere getirilen ilaçların, yolcuların seyahatleri süresince kullanmaları gerektiğine ilişkin gümrük idaresine belge (sağlık kuruluşundan alınan rapor, doktor raporu veya reçete vb.) ibraz edilmesi koşuluna bağlı olarak, ülkemizde kalınacak süre göz önünde bulundurularak, makul miktardaki ilacın girişine izin verilecektir." (Medicines for personal treatment, carried by the passenger or sent up to one month before or three months after arrival, are let in at a reasonable quantity, taking the length of stay into account, on condition that a document showing the passenger needs them during the trip is shown to customs: a report from a health institution, a doctor's report, a prescription or similar.) No number of days or units is given. | [Ticaret Bakanlığı, Yolcu Muafiyetleri FAQ, question 7](https://ticaret.gov.tr/gumruk-islemleri/sikca-sorulan-sorular/bireysel/yolcu-muafiyetleri), page dated 3 Mar 2026, official, summary |
| Rx default, list entry | Ek-9, section "SAĞLIK CİHAZLARI" (health items): "3- Şahsi tedavide kullanılan ilaçlar" (medicines used for personal treatment), with the same condition: "gümrük idaresine belge (sağlık kuruluşundan alınan rapor, doktor raporu veya reçete vb.) ibraz edilmesi halinde ülkemizde kalacağı gün sayısı da göz önünde bulundurularak makul miktardaki ilaçların girişine izin verilecektir." (if a document is shown to customs, a reasonable quantity is let in, taking into account the number of days the passenger will stay). | [Gümrükler Genel Müdürlüğü, Genelge 2009/60 "Yolcu İşlemleri", 14 May 2009](https://ticaret.gov.tr/data/5d483ce013b8762b40ceaecf/353684c6ee5ccc87e24fc1b449add312.pdf), pp. 4 to 5, official |
| Rx default, brochure | Same wording as the FAQ, ending "makul miktardaki ilacın girişine izin verilir" (a reasonable quantity is let in). | [Ticaret Bakanlığı, Yolcu Muafiyeti Bilgilendirme Broşürü](https://ggm.ticaret.gov.tr/data/5dedfe4d13b876e93804ba65/2d698f814e305503cef2d16dfd54a9a8.pdf), p. 3, official, summary (undated) |
| Rx default, English | "A document (e.g., medical report, doctor's prescription) must be presented to customs", "A reasonable quantity of medication will be allowed based on the duration of stay." | [Turkish MFA, Information on Turkish Customs](https://www.mfa.gov.tr/turkiye_ye-ait-gumruk-bilgileri.en.mfa), official, summary |
| Documents | A report from a health institution, a doctor's report or a prescription ("rapor, doktor raporu veya reçete vb."), shown to customs. Nothing is stated about language, original packaging or translation. | FAQ question 7; Genelge 2009/60 |
| OTC default | No separate rule found. The FAQ, brochure and Ek-9 entry say "ilaç" (medicine) without separating prescription and non-prescription medicines, and attach the document condition to all of them. | Same sources |
| Unregistered medicines | The Yurt Dışından İlaç Temini Yönetmeliği (regulation on supplying medicines from abroad, RG 3 Feb 2023, No. 32093) governs supply of "ülkemizde henüz ruhsatlı olmayan veya ruhsatlı olup da çeşitli sebeplerle piyasada bulunmayan beşeri tıbbi ürünlerin" (medicines not yet licensed in Türkiye, or licensed but not on the market). Its scope article excludes products that "Şahsi eşya, kullanım alanı ve miktarı dikkate alındığında ticari amaçla ithal edilmediği anlaşılan" (given their personal nature, use and quantity, are understood not to be imported commercially) and are "ev ve özel yaşamla ilgili bir ihtiyacı karşılamaya yönelik tedarik edilen" (procured for a household or private need). | [Lexpera copy of the regulation, art. 1 and 2](https://www.lexpera.com.tr/resmi-gazete/metin/yurt-disindan-ilac-temini-yonetmeligi-32093), secondary (law mirror of the Resmî Gazete text) |
| Unregistered, TİTCK guide | TİTCK's guide on supplying medicines from abroad (EDİT-KLVZ-02) describes the prescription-based route through institutions and a review commission. It does not mention passengers or baggage. | [TİTCK, Yurt Dışından İlaç Temini Kılavuzu](https://titck.gov.tr/storage/Archive/2024/legislation/YurtDndanlaTeminiKlavuzu_1b73137c-a348-467a-a338-d0a898d4d29e.pdf), official |
| Lead time | None stated. No document needs to be issued in advance. | FAQ question 7 |

**Open points for the ruling:**
1. **No number.** All official texts say "makul miktar" (a reasonable quantity) tied to the length of stay. Should `maxDays` stay empty, with the rule `text` saying "a reasonable amount for your stay"?
2. **One rule for Rx and OTC.** The customs texts don't separate them, and ask for a report or prescription for any medicine. Should the OTC default carry the same document condition?
3. **coversUnregistered.** The customs allowance doesn't mention a Turkish licence (ruhsat). The 2023 regulation excludes non-commercial personal-effects imports from its scope, which points to the passenger allowance being separate from licensing. No text says in words that an unlicensed medicine may be carried. The regulation was read through a law mirror, not the Resmî Gazete.
4. **Genelge 2009/60 is from 2009.** The 2026 FAQ repeats its wording, so the rule appears unchanged. The FAQ cites decision 2009/15481 and Genelge 2011/39 as the current basis. Neither was read.

**Not found:**
- The Resmî Gazete pages for 3 Feb 2023 loaded, but the regulation wasn't located among them, so it was read only through Lexpera.
- Decision 2009/15481 (Ek-9) on mevzuat.gov.tr was not located.

---

## Morocco (MA)

Customs (Administration des Douanes et Impôts Indirects, ADII) publishes the passenger rules. Both documents found are written for Moroccans resident abroad (MRE). No ADII text for foreign visitors was found.

### Carry rules

| Item | Rule | Source |
|---|---|---|
| Rx default | "Pour l'importation de médicaments destinés strictement à un usage personnel, il y'a lieu de : Produire les documents médicaux y afférents (certificat médical, ordonnance, etc.) ; Souscrire un engagement de n'utiliser les médicaments importés que pour leurs besoins personnels et de réexporter la quantité non utilisée au terme de leur séjour." (To import medicines strictly for personal use: show the related medical documents, such as a medical certificate or prescription, and sign an undertaking to use the medicines only for personal needs and to take the unused quantity back out at the end of the stay.) No quantity or day limit is stated. | [ADII, Circulaire n° 6659/311, 28 May 2025, Opération Marhaba 2025, I.3.3](https://www.finances.gov.ma/Publication/adii/2025/circulaire_96034.pdf), official |
| Rx default, 2026 guide | "Les médicaments à usage personnel peuvent bénéficier de la franchise douanière. Pour cela, il vous suffit, au moment de leur importation, de produire les documents médicaux y afférents (certificat médical, ordonnance, etc.)." (Medicines for personal use are duty free. You only need to show the related medical documents, such as a medical certificate or prescription, when you bring them in.) This guide doesn't mention the undertaking. | [ADII, Guide Douanes Marocains du Monde 2026](https://casainvest.ma/sites/default/files/Guide%20Douanes%20MDM%202026.pdf), p. 7, official, summary (ADII guide, hosted by the Casablanca investment centre) |
| Beyond personal use | 2025 circular: "l'importation de médicaments, pour un usage autre que personnel, est subordonnée à autorisation du Département chargé de la Santé et au paiement des droits et taxes." 2026 guide: "subordonnée à autorisation de l'Agence Marocaine des médicaments et des produits de santé" (AMMPS). | Same sources |
| Documents | A medical certificate or prescription ("certificat médical, ordonnance, etc."). The 2025 circular adds the signed undertaking. Nothing is stated about language or packaging. | Same sources |
| OTC default | No separate rule found. Both texts say "médicaments" without separating prescription and non-prescription medicines. | Same sources |
| Unregistered medicines | Neither customs text mentions registration (AMM). Law 17-04 (Code du médicament et de la pharmacie) was not read. | See Not found |
| Lead time | None stated. The undertaking is signed at entry. | 2025 circular |

**Open points for the ruling:**
1. **Audience.** Both texts are for MRE. Do they apply to foreign visitors? No ADII text for other travelers was found.
2. **No number.** No quantity or day limit. The undertaking ties the amount to the stay ("au terme de leur séjour"). Should `maxDays` stay empty?
3. **The undertaking.** The 2025 circular requires it, the 2026 guide doesn't mention it. Secondary press ([Bladi.net](https://www.bladi.net/medicaments-maroc-mre-presenter-douane,121523.html)) says the form is available at the customs office on entry. Not checked against an official page.
4. **coversUnregistered** is open. No text read on medicines without a Moroccan AMM.
5. **Law reform.** The press reports a reform of Law 17-04 adopted in June 2026 ([Le360](https://fr.le360.ma/economie/reforme-du-code-du-medicament-le-maroc-accelere-sa-mise-a-niveau-vers-les-standards-de-loms_USRV3QKGOJECRHH6JJB2UQIN4A/), secondary). Not checked.

**Not found:**
- Law 17-04, consolidated text on adala.justice.gov.ma ([2024 version](https://adala.justice.gov.ma/api/uploads/2024/03/27/code%20du%20medicament-1711530608794.pdf)): the site did not answer (connection timed out twice).
- No page on douane.gov.ma, sante.gov.ma or ammps.sante.gov.ma for non-MRE travelers bringing medicines was found.
- The [UK FCDO Morocco health page](https://www.gov.uk/foreign-travel-advice/morocco/health) gives no quantity or document rule.

---

## Ethiopia (ET)

The medicines regulator (EFDA, under Proclamation 1112/2019) sets the personal-use import rule. A Ministry of Finance directive sets the customs duty-free list.

### Carry rules

| Item | Rule | Source |
|---|---|---|
| OTC default | "1. Over-the-Counter (OTC) Medicines: May be imported for personal use without a prescription. Official request submitted by an individual to the Ethiopian Food and Drug Authority (EFDA) for the clearance and release of pharmaceutical products intended solely for personal use. A copy of the patient's National ID or passport is mandatory. Quantity is limited to a maximum 90-day supply. Importation exceeding this limit requires prior EFDA authorization." | [EFDA, Guideline for Medicine and Medicine Raw Material Port Clearance, EFDA/GDL/077 v001, effective 29 Aug 2025, section 6](https://www.efda.gov.et/wp-content/uploads/2025/09/Guideline-For-Medicine-and-Medicine-Raw-Material-Port-Clearance-version-001-2025.pdf), pp. 17 to 18, official |
| Rx default | "2. Prescription-Only Medicines (POM): Official request submitted by an individual to the Ethiopian Food and Drug Authority (EFDA) ... A copy of the patient's National ID or passport is mandatory. Must be accompanied by a valid prescription issued by a licensed medical practitioner. ... Maximum quantity allowed is a 90-day supply. For treatments exceeding 90 days, EFDA may authorize importation up to a 6-month supply, subject to submission of full medical documentation." | Same, section 6, p. 18 |
| Documents | OTC: request to EFDA plus a copy of the ID or passport. Rx: the same plus a valid prescription from a licensed practitioner. | Same |
| Customs duty-free list | Item 15: "Medicines, Facilities and Treatment Medicines used by the passenger", measure "Pieces", permitted amount "As needed for a person". | [Ministry of Finance, Directive No. 923/2014 (E.C.) on goods imported or exported for personal use, cover letter dated 9/9/2022, art. 4(1)](https://www.ethiopianairlines.com/docs/globallibraries/default-document-library/minster-of-finance-english.pdf?sfvrsn=a2024561_1), secondary (English translation hosted by Ethiopian Airlines) |
| Unregistered medicines | Section 6 doesn't mention registration. The guideline's scope says it aims "to prevent the entry of substandard, falsified, or unregistered medicines", and its inspection section lists "Products that is unregistered, where registration is required" as grounds for action. Those passages are written for commercial consignments. | EFDA/GDL/077, foreword and section 8, official |
| Lead time | None stated. Section 6 asks for an "official request" to EFDA but gives no processing time or say when it must be filed. | EFDA/GDL/077, section 6 |
| Controlled (context only) | Directive 1121/2025, art. 7(5): "Any patient traveling from abroad shall bring into the country only a quantity of narcotic or psychotropic medicine that will last no more than three months". | [EFDA, Narcotic and Psychotropic Medicine Control Directive No. 1121/2025](https://www.efda.gov.et/wp-content/uploads/2025/12/Narcotic-and-Psychotropic-Medicine-Control-Directive-1121-የናርኮቲክ-እና-የሳይኮትሮፒክ-መድኃኒት-ቁጥጥር-መመሪያ-ቁጥር-1121-2018.pdf), official. The site's ET controlled rule was not compared with it. |

**Open points for the ruling:**
1. **Does section 6 apply to baggage?** The guideline's scope covers "all designated ports of entry, including Bole International Airport" but is written for importers and consignments. Section 6 never names travelers or baggage. The narcotic directive does name "patient traveling from abroad". If section 6 covers travelers, an EFDA "official request" is needed even for OTC medicines.
2. **90 days for both.** OTC and Rx both cap at a 90-day supply. Rx may go to 6 months with EFDA authorization. A candidate `maxDays` is 90 for both.
3. **Two documents disagree on quantity.** EFDA says 90 days. The customs directive says "As needed for a person". The customs text was read only in an unofficial English translation.
4. **coversUnregistered** is open. Section 6 is silent. The registration language elsewhere in the guideline targets commercial imports.
5. **Lead time** is open. No processing time is given for the EFDA request.

**Not found:**
- No page on ecc.gov.et (Customs Commission) for passengers and medicines was found. The Ministry of Finance directive was read only in the airline-hosted English copy.
- No EFDA web page for travelers was found.
- The [UK FCDO Ethiopia health page](https://www.gov.uk/foreign-travel-advice/ethiopia/health) gives no quantity or document rule.

---

## Summary of what each sheet needs

| Country | Rx default | OTC default | coversUnregistered | Lead time |
|---|---|---|---|---|
| Türkiye | Found: a "reasonable quantity" for the length of stay, with a report or prescription shown to customs (FAQ 2026, Genelge 2009/60). Open: no number (point 1). | Found: no separate rule. The same text and document condition cover all medicines. Open: point 2. | Open: customs texts don't mention a licence. The 2023 regulation excludes personal-effects imports from its scope (law mirror only). Point 3. | Found: none stated. |
| Morocco | Found: duty free for personal use with a medical certificate or prescription, plus a signed undertaking to take unused medicine back out (ADII 2025). Open: written for MRE only (point 1), no number (point 2). | Found: no separate rule. | Open: no text read. Law 17-04 site didn't load. | Found: none stated. Undertaking signed at entry. |
| Ethiopia | Found: 90-day supply, with a valid prescription, ID or passport copy and a request to EFDA. Up to 6 months with EFDA authorization (EFDA/GDL/077). Open: whether it applies to baggage (point 1). | Found: 90-day supply, no prescription, ID copy and request to EFDA. Open: same as Rx. | Open: section 6 is silent. | Open: request to EFDA required, no time given. |
