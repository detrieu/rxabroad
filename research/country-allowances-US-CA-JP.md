# Country brief: general medicine allowances for the United States, Canada and Japan

Researched 2026-12-15. This brief collects sources for ruling on the general carry rules (Rx default, OTC default, `coversUnregistered` and any document lead time) for three countries that already have a controlled-medicine rule on the site. Controlled medicines are not covered here. It records what each source says. Nothing here is ruled, and nothing has been entered into the data.

Sources are rated as follows:
- **Official:** the relevant passage was read in a government or regulator document.
- **Official, summary:** a regulator's own web page summarising the rule. The underlying regulation was not read.
- **Secondary:** a foreign government, a travel guide, a law firm, a law mirror or the press. Use these for leads only.

All pages were read on 2026-12-15. Open points are numbered per country.

---

## United States (US)

Two bodies set the rule. US Customs and Border Protection (CBP) examines baggage. The Food and Drug Administration (FDA) decides on drugs, through its personal importation policy. The DEA rules on controlled substances, which the site already covers.

### Carry rules

| Item | Rule | Source |
|---|---|---|
| Scope | The traveler rules apply "if you are traveling with any Prescription (Rx) or Over-The-Counter (OTC) medications". | [CBP, Prohibited and restricted items](https://www.cbp.gov/travel/us-citizens/know-before-you-go/prohibited-and-restricted-items), official, summary |
| Rx default, visitors (quantity) | "Bring no more than a 90-day supply of medication." "Travel with no more than you need for your personal use during your stay." | CBP page, official, summary |
| Rx default, visitors (FDA) | "The FDA will allow foreign nationals to bring or ship a 90-day supply of drug products." "A foreign national is any person who is not a citizen or permanent resident of the U.S." | [FDA, Personal Importation](https://www.fda.gov/industry/import-basics/personal-importation), content current as of 08/18/2025, official, summary |
| Documents, visitors | "you should have with you a valid prescription or doctor's note, written in English, to bring medication to the U.S." "The medication should be in its original container with the doctor's instructions printed on the bottle." "If you don't have the original container, bring a copy of your prescription or a letter from your doctor explaining your condition". | CBP page, official, summary |
| Stays over 90 days | "If the foreign national is staying longer than 90 days, they may have additional medication sent to them." Suggested documents for shipments: "A copy of the visa/passport," "Letter from doctor," "Copy of Prescription (in English)." | FDA page, official, summary |
| US citizens and residents | "You should travel only with your own medication that was prescribed to you by a licensed physician". "in most cases, it's illegal for a U.S. citizen to obtain drugs from outside the U.S. and import for personal use." "The FDA generally considers such drugs unapproved." | CBP page, official, summary |
| Declaration | The CBP page does not mention declaring non-controlled medicines. | CBP page |
| OTC default | No separate OTC quantity was found. CBP names Rx and OTC together under the same FDA rules. The 90-day line on the CBP page says "medication" without separating the two. | CBP page |
| Unregistered (FDA page) | "If a drug is approved for use in another country but is an unapproved new drug in the U.S. it is illegal to import." FDA may "consider a more permissive decision" when, among other conditions, "The consumer affirms in writing that the product is for personal use", "The quantity is generally not more than a three month supply" and the person can "Provide evidence that the product is for the continuation of a treatment begun in a foreign country." A separate route covers products "not for treatment of a serious condition and there is no known significant health risk". | FDA page, official, summary |
| Unregistered (FDA manual) | "FDA personnel are not to examine personal baggage. This responsibility rests with the CBP." FDA "may consider a more permissive decision in the following situations: 1. When the intended use is appropriately identified, such use is not for treatment of a serious condition, and the product is not known to represent a significant health risk; or 2. When a) the intended use is unapproved and for a serious condition ... d) the individual seeking to import the product affirms in writing that it is for the patient's own use (generally not more than 3 month supply) and provides the name and address of the doctor licensed in the U.S. responsible for his or her treatment with the product, or provides evidence that the product is for the continuation of a treatment begun in a foreign country." Also: "this should not be interpreted as a license to individuals to bring in such shipments." | [FDA Regulatory Procedures Manual, ch. 9, 9-2-3 and 9-2-5](https://www.fda.gov/media/71776/download), March 2024, version 05, official |
| Lead time | No pre-travel document or application was found for non-controlled medicines. | none |

**Open points for the ruling:**
1. **Visitors and citizens differ.** CBP and FDA allow foreign nationals a 90-day supply. For US citizens CBP says importing drugs obtained abroad is illegal "in most cases". Should the Rx rule speak to visitors only, as the site's other countries do?
2. **`coversUnregistered` is discretion, not a right.** The text says a drug unapproved in the US "is illegal to import". The 90-day allowance for foreign nationals does not say whether it is limited to FDA-approved drugs. The personal importation policy is enforcement discretion, case by case, and the manual says it is not "a license". Ruling options: "no", or "yes, at the officer's discretion, up to 3 months".
3. **"Prescription or doctor's note".** CBP says "should have", not "must have". The ruling decides whether the rule text says "carry" or "bring if you can".
4. **OTC.** No separate number. Should the OTC default reuse 90 days, or leave `maxDays` empty with a "personal use" text?

---

## Canada (CA)

Health Canada sets the rule under the Food and Drugs Act and its regulations. The Canada Border Services Agency (CBSA) enforces it at the border and repeats it in a memorandum.

### Carry rules

| Item | Rule | Source |
|---|---|---|
| Rx default, visitors | "Visitors entering Canada may bring a personal quantity of a prescription drug", for themselves or a person or animal under their care travelling with them. | [Health Canada, Bringing health products into Canada for personal use (GUI-0116)](https://www.canada.ca/en/health-canada/services/drugs-health-products/compliance-enforcement/importation-exportation/personal-use-health-products-guidance/document.html), page dated 2026-07-13, official, summary |
| Quantity | Personal use means "no more than a 90-day supply or a single course of treatment, whichever is less", based on the product's directions for use. | GUI-0116, "What is meant by personal use?" |
| Quantity (CBSA) | Visitors and non-residents "are permitted to import a single course of treatment or a 90-day supply" of a prescription drug (para. 46). | [CBSA Memorandum D19-9-1](https://www.cbsa-asfc.gc.ca/publications/dm-md/d19/d19-9-1-eng.html), July 2023, official, summary |
| Packaging | "Health products you bring into Canada for personal use must either:" "be in the package dispensed by the hospital or pharmacy," "be in the original retail package, or," "have the original label attached to it" (the label must say what the product is and contains). | GUI-0116, "Are there shipping or packaging requirements?" |
| Documents | Directions for use may come from "an official prescription, hospital/pharmacy dispensing instructions, or a doctor's order included with the health product". No requirement to carry a prescription or a letter was found as a separate condition. Visitors "must be ready to provide evidence of their visitor status." | GUI-0116 |
| Stays over three months | "Visitors staying in Canada for more than three months may bring into Canada an additional 90-day supply" every three months, by mail or courier. | GUI-0116 |
| Canadian residents | "Generally, residents of Canada are not allowed to bring prescription drugs into Canada". Exceptions include "Canadian residents returning to Canada with prescription drugs that were prescribed and filled in Canada", and residents continuing a treatment begun abroad. | GUI-0116, "Residents of Canada" |
| Legal basis | CBSA cites Food and Drug Regulations s. C.01.045, which restricts importing prescription drugs to practitioners, manufacturers, wholesalers, pharmacists and "a resident of a foreign country while a visitor in Canada" (paras. 35, 41, as summarised by CBSA). | CBSA D19-9-1. The regulation itself was not read (see Not found). |
| OTC default | "Residents of Canada and visitors are permitted to bring into Canada a personal use quantity" of OTC medicines and natural health products "without requiring specific licences for the import". The same 90-day or single-course limit applies. CBSA: "up to a 90-day supply of veterinary health products, natural health products and non-prescription drugs" every 90 days, with the original label and "no indication of sale in Canada" (para. 50). | GUI-0116; CBSA D19-9-1 |
| Unregistered | Neither document states that a personal-use import must be authorized in Canada (DIN, NPN). Both name market authorization only for drugs for food-producing animals. GUI-0116 points to the Special Access Program for human drugs "not granted market authorization in Canada", which a physician requests. | GUI-0116; CBSA D19-9-1 |
| Declaration | Neither document asks travellers to declare non-controlled medicines. | GUI-0116; CBSA D19-9-1 |
| Lead time | No pre-travel document or application was found for non-controlled medicines. | none |

**Open points for the ruling:**
1. **`coversUnregistered`.** No passage ties the personal-use allowance to Canadian authorization, and none says it covers unauthorized drugs either. The CBSA summary of C.01.045 lets "a resident of a foreign country while a visitor in Canada" import prescription drugs without naming authorization. Reading the regulation would settle it.
2. **"Whichever is less".** The limit is the lesser of 90 days and a single course. The rule text could say "up to 90 days, or one course of treatment if shorter".
3. **Residents.** The visitor rule is clear. Residents are allowed only for drugs prescribed and filled in Canada, or for a treatment begun abroad. Should the rule note this?

---

## Japan (JP)

The Ministry of Health, Labour and Welfare (MHLW) sets the rule under the Pharmaceuticals and Medical Devices Act (医薬品医療機器等法). Regional Bureaus of Health and Welfare (地方厚生局) issue the import confirmation (輸入確認証, Yunyu Kakunin-sho), which replaced the Yakkan Shoumei (薬監証明) on 1 September 2020.

### Carry rules

| Item | Rule | Source |
|---|---|---|
| Personal import includes travellers | "一般の個人が自分で使用するために輸入(いわゆる個人輸入)する場合(海外から持ち帰る場合を含む。)には、原則として、地方厚生局に必要書類を提出して、営業のための輸入でないことの証明を受ける必要がありますが、" "以下の範囲内については特例的に、税関の確認を受けたうえで輸入することができます。" (When an individual imports for their own use, including bringing goods back from abroad, they normally need a regional bureau's confirmation that it is not a commercial import, but within the limits below they may import after customs checks.) | [MHLW, 医薬品等の個人輸入について](https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/iyakuhin/kojinyunyu/topics/tp010401-1.html), no page date, official, summary |
| Rx default | "毒薬・劇薬・処方箋医薬品" (poisons, powerful drugs, prescription drugs): "用法用量からみて1ヶ月分以内" (up to one month's supply by the directions for use). English page: "Poison, Deadly poison, Prescription drug : Up to 1 month supply". | MHLW Japanese page; [MHLW, Information for those who are bringing medicines for personal use into Japan](https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/iyakuhin/kojinyunyu/topics/tp010401-1_00001.html), no page date, official, summary |
| OTC default | "その他の医薬品・医薬部外品" (other medicines, quasi-drugs): "用法用量からみて2ヶ月分以内" (up to two months' supply). English: "Other Drugs, Quasi drugs : Up to 2 month supply". | Same pages |
| Topicals | "標準サイズで1品目24個以内" (up to 24 per item, standard size), excluding poisons, powerful drugs and prescription drugs. English: "Drug for external use ... Up to 24 per one item". | Same pages |
| Injections | "Injectable drug and Syringe for the drug: Up to 1 month supply". | MHLW English page |
| Customs restatement | "Volume of two-month's consumption or less"; "Within one-month's consumption or less, in case of poisons, deadly poisons and prescription drugs"; "24 pieces or less of normal sizes per item". | [Japan Customs, Customs Answer 1806](https://www.customs.go.jp/english/c-answer_e/imtsukan/1806_e.htm), official, summary |
| Own use only | "輸入者自身が自己の個人的な使用に供することが前提" (the importer's own personal use is the premise). Resale, gifts and importing for others are not allowed. | MHLW Japanese page |
| Above the limits | "上記の範囲を超えた個人輸入の場合、輸入確認の申請が必要となります。" (Above these limits, an import confirmation is needed.) English: "you have to apply for Import Confirmation, and receive it before you leave home, and show it to the officer at customs." | MHLW Japanese and English pages |
| Documents for the confirmation | Application form (様式第97の3, two copies), a product description (商品説明書, 様式3) per product, and "医師からの処方箋（写）又は指示書（写）など" (a copy of the doctor's prescription or instructions) dated within 6 months, naming the importer, the product, the hospital and the doctor. For baggage the form also lists the customs "連絡票" (liaison slip) and "携帯品留置証" (detention receipt), which applies when goods are held at the airport. | [Kanto-Shinetsu Regional Bureau, 個人輸入 提出書類](https://kouseikyoku.mhlw.go.jp/kantoshinetsu/000398137.pdf), no date, official |
| Online application | "令和7年7月１日から特段の理由がない場合は、原則「医薬品等輸入確認情報システム」により医薬品等の輸入確認申請を行うこととなりました。" (From 1 July 2025, applications are made online through the import confirmation system unless there is a special reason.) Personal use is one of the online categories. | [Kanto-Shinetsu, 電子申請利用の原則化について](https://kouseikyoku.mhlw.go.jp/kantoshinetsu/000405273.pdf), official; [MHLW, 医薬品等輸入確認情報システム](https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/iyakuhin/kojinyunyu/topics/index_00021.html), official, summary |
| Lead time | "２～３営業日程度で輸入確認証が発行され" (the certificate is issued in about 2 to 3 business days, online). MHLW's English page says it must be received "before you leave home". No minimum lead time is stated for non-controlled medicines. | Kanto-Shinetsu online notice; MHLW English page |
| Lead time, psychotropics (for comparison) | For psychotropics above one month or as injections: "出国日又は入国日の ２週間前までです。" (by two weeks before departure or entry). This is the controlled rule the site already has. | [MHLW Narcotics Control Department, shinsei6](https://www.ncd.mhlw.go.jp/shinsei6.html), official, summary |
| Unregistered | No page states outright that the allowance covers medicines unapproved in Japan. The MHLW Japanese page frames personal import as an exception to the approval and licence needed for import "営業のために" (for business). An MHLW notice lists "医師の適切な指導のもとに使用されなければ健康被害のおそれがある未承認の医薬品" (unapproved medicines that risk harm unless used under a doctor's supervision), such as isotretinoin, thalidomide and misoprostol, as needing MHLW confirmation "数量にかかわらず" (regardless of quantity). Listing these unapproved medicines as exceptions implies other unapproved medicines fall under the general limits, but no text says so. | MHLW Japanese page; [MHLW notice 医薬監麻発0210第5号, 10 Feb 2025](https://www.mhlw.go.jp/content/001623209.pdf), official |

**Open points for the ruling:**
1. **`coversUnregistered`.** Read through the Feb 2025 notice, the allowance appears to cover unapproved medicines, except listed ones that need confirmation at any quantity. No sentence says so directly. Ruling options: "yes, except medicines on MHLW's confirmation list", or leave open.
2. **Lead time.** Online issue takes about 2 to 3 business days, and MHLW says to have the certificate "before you leave home". The 2-week figure on the site applies to psychotropics and narcotics. Should the general rule say "apply before you travel" with no day count, or adopt a figure?
3. **Rx vs OTC.** The split is by Japanese classification: one month for medicines Japan classes as prescription (処方箋医薬品), poisons or powerful drugs; two months for others. A medicine sold OTC at home but prescription-only in Japan falls under one month. The rule text may need to say "medicines that are prescription-only in Japan".
4. **No prescription asked within the limits.** The pages do not ask travellers to carry a prescription within the limits. A copy is needed only for the import confirmation.

---

## Not found

- **Canada:** [Food and Drug Regulations, laws-lois.justice.gc.ca](https://laws-lois.justice.gc.ca/eng/regulations/C.R.C.,_c._870/) returned 403. Section C.01.045 is cited here only as CBSA summarises it. The old Health Canada page `.../importation-exportation/personal-importation-drugs.html` returned 404. A direct download of GUI-0116 failed. It was read through the page reader only, so quotes are short.
- **Canada:** no CBSA traveller page on non-controlled medicines was found (`cbsa-asfc.gc.ca/travel-voyage/rpi-ipr-eng.html` returned 404).
- **Japan:** the MHLW English Q&A ([qa2.pdf](https://www.mhlw.go.jp/english/policy/health-medical/pharmaceuticals/dl/qa2.pdf)) returned 404. The Japanese embassy pages in the US ([Washington](https://www.us.emb-japan.go.jp/itpr_en/bringing-medications-to-japan.html), [Los Angeles](https://www.la.us.emb-japan.go.jp/itpr_en/bringing_medications.html)) returned 403. A search excerpt says one embassy page advises applying "at least two weeks in advance". Not read, so not used.
- **Japan:** the Japanese Customs Answer 1806 page loaded with broken encoding. The English version was used instead.
- **US:** no source sets a separate OTC quantity.

---

## Summary

| Country | Rx default | OTC default | coversUnregistered | Lead time |
|---|---|---|---|---|
| US | Found: visitors up to 90 days, prescription or doctor's note in English, original container (CBP, FDA). Open: US citizens' position (point 1), "should" vs "must" (point 3). | Open: no separate figure. CBP groups Rx and OTC under the same rules (point 4). | Open: FDA calls unapproved imports illegal, with case-by-case discretion up to 3 months (point 2). | Found: none for non-controlled medicines. |
| CA | Found: visitors up to 90 days or one course, whichever is less, in pharmacy, retail or labelled packaging (GUI-0116, CBSA D19-9-1). Open: residents (point 3). | Found: same 90-day or one-course limit, no licence needed, original label. | Open: no text requires Canadian authorization, none confirms coverage. Regulation C.01.045 not read (point 1). | Found: none for non-controlled medicines. |
| JP | Found: up to 1 month for medicines prescription-only in Japan (MHLW). Above that, import confirmation with a prescription copy. Open: wording for the Japanese classification (point 3). | Found: up to 2 months; topicals 24 per item (MHLW, Customs). | Open: implied yes, except MHLW's listed medicines needing confirmation at any quantity (point 1). | Found: online issue in about 2 to 3 business days, certificate needed before leaving home. Open: no minimum day count for non-controlled medicines (point 2). |
