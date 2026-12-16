# Country briefs: Taiwan, Switzerland, Brazil

Researched 2026-12-16. These collect sources for adding the three as full countries: carry rules, controlled classes and the registry export. They record what each source says. Nothing here is ruled, and nothing has been entered into the data.

Sources are rated as follows:
- **Official:** the relevant passage was read in a government or regulator document.
- **Official, summary:** a regulator's own web page or guidance summarising the rule. The underlying regulation was not read.
- **Secondary:** a law firm, the press or another non-government page. Use these for leads only.

No registry was queried or downloaded. What is said about a registry export comes from its catalogue page or data dictionary, or from a search excerpt where marked.

---

## Taiwan (TW)

### Carry rules

| Item | Rule | Source |
|---|---|---|
| Non-prescription | "A passengers may carry up to 12 bottles (boxes, cans, bars, sticks) of one kind of non- prescription medicine and a total amount of 36 bottles (boxes, cans, bars, sticks) is allowed for one passenger." (sic) | [Kaohsiung Customs, Medicines for personal use](https://web.customs.gov.tw/ekaohsiung/singlehtml/47162cfe8dc340c19aae0fa7758a7db3?cntId=596b8756c6714918aa786f2f773d9dc1). Official, summary |
| Prescription, no prescription shown | "up to 2 months use if no prescription (or a supporting document) is presented" | Same page |
| Prescription, with prescription | "shall not exceed the reasonable amount stated on the prescription (or supporting document) and shall not exceed the amount for 6 month use" | Same page |
| Injections | "a prescription (or a supporting document) shall be presented through Customs" | Same page |
| Status differs abroad | "Where a prescription medicine in ROC is considered non-prescription medicine in the exporting country, the amount allowed for non- prescription medicine shall apply." | Same page |
| Over the limit | A permit from the Taiwan FDA is required for customs clearance. | Same page |
| Legal basis | 入境旅客攜帶行李物品報驗稅放辦法, article 4 and its annex table. Amended 民國115年01月30日 (30 Jan 2026). | [Laws database](https://law.moj.gov.tw/LawClass/LawContent.aspx?PCODE=G0350003). Official (article read, annex PDF not read) |
| Chinese text of the limits | 「非處方藥每種至多十二瓶(盒、罐、條、支)，合計以不超過三十六瓶(盒、罐、條、支)為限。」「處方藥未攜帶醫師處方箋(或證明文件)以二個月用量為限。」 | [Taiwan FDA personal-use FAQ](https://www.fda.gov.tw/tc/includes/GetFile.ashx?id=f639245467983366472&type=3&iid=11974). Official, summary |

### Controlled medicines

| Item | Rule | Source |
|---|---|---|
| At the border | 「旅客或隨交通工具服務人員攜帶之管制藥品，須憑醫療院所之醫師處方箋(或出具之證明文件)，並以治療其本人疾病者為限，其攜帶量不得超過該醫師處方箋(或出具之證明文件)，且以六個月用量為限。」 (prescription or medical certificate, own treatment only, no more than prescribed, at most 6 months) | Taiwan FDA FAQ above. Official, summary |
| Schedules 1 to 3, optional filing | Travellers "may fulfill the statement" with a diagnostic certificate and file it with the TFDA. Sent by post, "approximately take 7 working days". | [TFDA, Statement for patients carrying Schedule 1, 2 or 3 controlled drugs](https://www.fda.gov.tw/eng/lawContent.aspx?cid=5061&id=3079). Official |
| Post | "the government authority does not allow any controlled drugs to be sent via postal or courier services to Taiwan" | Same page |
| Carrying | "Controlled drugs should be carried by the person at all times" | [TFDA news](https://www.fda.gov.tw/eng/newsContent.aspx?id=31314). Official, summary |

**Schedules for our medicines** ([TFDA schedules and items](https://www.fda.gov.tw/tc/includes/GetFile.ashx?mID=172&id=50709), Official, read in part):
- Schedule 3: methylphenidate.
- Schedule 4: alprazolam, zolpidem, tramadol (reclassified to item 70 of Schedule 4).
- Listed, schedule number to be read in full: lisdexamphetamine, clonazepam.
- Not read: oxycodone, hydrocodone, amphetamine, codeine, diazepam, lorazepam, pseudoephedrine, modafinil, pregabalin, testosterone.

### Registry export

| Item | Finding |
|---|---|
| Dataset | [全部藥品許可證資料集 (all drug licences), data.gov.tw 9122](https://data.gov.tw/dataset/9122) |
| Updates | Every 7 days |
| Licence | Open Government Data License, version 1.0. Free. |
| Useful fields | 中文品名 and 英文品名 (names), 主成分略述 (main ingredients), 藥品類別 (drug category), 管制藥品分級級別 (controlled schedule), 註銷狀態 (cancelled), 有效日期 (valid until) |
| Format | Compressed ZIP |

### Open
- TW 1: `coversUnregistered`. No source read says whether the limits cover medicines with no Taiwan licence.
- TW 2: the Customs page says more than the limit needs a permit for Rx and OTC, and a certified statement for controlled drugs. Whether a visitor can get either before arrival was not read.
- TW 3: the 藥品類別 values that mean prescription, pharmacist-only and OTC need the sample file.

### For the maintainer to save
- One export file from dataset 9122.
- The full schedules PDF.
- The annex table PDF of the luggage regulation.

---

## Switzerland (CH)

### Carry rules

| Item | Rule | Source |
|---|---|---|
| Ordinary medicines | "Private individuals may import up to one month’s supply of medicinal products that are not narcotics into Switzerland for their own use." | [Swissmedic, Entering Switzerland with medicinal products](https://www.swissmedic.ch/en/product-safety/narcotics/Kranke-Reisende/einreise-in-die-schweiz-mit-medikamenten). Official, summary |
| Unregistered medicines | "Whether or not the products are authorised in Switzerland is irrelevant." | Same page |
| Paperwork | "No medical certificates or other documents are required." | Same page |
| What a month is | "One month’s supply refers to the prescription by the doctor or the dosage recommendation in the package leaflet." | Same page |
| Longer stays | "It is not possible to import more than a month’s supply of medicinal products into Switzerland. Exceptions or special authorisations are not possible." | Same page |
| Legal basis | Art. 20 para. 2 (a) TPA and art. 48 of the Medicinal Products Licensing Ordinance (AMBV) | [Swissmedic guideline (German)](https://www.swissmedic.ch/de/product-safety/illegal-therapeutic-products/swissmedic-leitfaden-arzneimittel-aus-dem-internet). Official, summary |

### Controlled medicines

| Item | Rule | Source |
|---|---|---|
| Limit | "The maximum quantity of narcotic-containing medicinal products that may be imported into Switzerland corresponds to a treatment duration of 30 days." | Swissmedic page above |
| Certificate | "Swissmedic recommends carrying the medicinal products with you (hand luggage) in their original packaging and having a certificate issued." A separate certificate for each medicine. Templates for Schengen and non-Schengen arrivals are on the page. | Same page |
| No permit | "without an import or export permit, provided that the quantity carried is no greater than that required for 30 days" | [Federal Office for Customs](https://www.bazg.admin.ch/en/narcotics-and-drugs-import-monitoring). Official, summary |
| Post | Private individuals may not send narcotics by post. | Swissmedic guidance (search excerpt) |

**Lists** ([BetmVV-EDI, SR 812.121.11](https://www.fedlex.admin.ch/filestore/fedlex.data.admin.ch/eli/cc/2011/363/20220930/de/pdf-a/fedlex-data-admin-ch-eli-cc-2011-363-20220930-de-pdf-a.pdf), Official, read in part, **version of 30 Sep 2022**):
- List a: methylphenidate, lisdexamfetamine.
- List b: alprazolam, zolpidem, lorazepam.
- Tramadol: in list b from 1 March 2023, but "Ready-to-use medicinal products containing tramadol are not subject to control" ([Swissmedic notice](https://www.swissmedic.ch/dam/jcr:8769dd1e-078e-4295-8f78-49e75513296c/tramadol-betmvv-edi-2023_en.1da8e15f6f267089da599c7feddcaadb.pdf)).
- Codeine preparations are partly exempt under list c.

### Registry export

| Item | Finding |
|---|---|
| Lists | [Swissmedic, Lists and directories](https://www.swissmedic.ch/en/therapeutic-products-lists-data/listen-und-verzeichnisse/verzeichnisse-humanarzneimittel): Excel files of authorised medicines, updated monthly |
| Open data | [opendata.swiss, Data relating to human and veterinary medicines](https://opendata.swiss/en/dataset/daten-von-human-und-tierarzneimitteln): terms of use "Open use" |
| Status | Each product has a dispensing category: A and B prescription only, D and E without prescription |

### Open
- CH 1: the lists were read in a 2022 version. Read the current one for every medicine.
- CH 2: how category D (pharmacy and drugstore advice) maps to OTC or PHARMACY is the pharmacist’s call.
- CH 3: whether the certificate is required or only recommended for controlled medicines.

### For the maintainer to save
- The Excel list of authorised medicines.
- The current BetmVV-EDI.

---

## Brazil (BR)

**The rule is about to change.** Anvisa opened public consultation CP 1.439/2026 on 30 Nov 2026. It would repeal chapter XII of RDC 81/2008, the current personal-import rule. Comments run to 5 Feb 2027 ([Anvisa consultation text](https://pesquisa.anvisa.gov.br/index.php/949735?lang=pt-BR), Official; dates from [KLA Advogados](https://www.klalaw.com.br/importacao-por-pessoa-fisica-muda-em-proposta-da-anvisa), Secondary).

### Carry rules

| Item | Rule | Source |
|---|---|---|
| Current rule | RDC 81/2008 chapter XII, as worded by RDC 28/2011. Personal-use import "somente é permitida quando destinada para uso individual do viajante com a devida prescrição médica" | [Anvisa enforcement decision](https://bibliotecadigital.anvisa.gov.br/jspui/bitstream/anvisa/20797/1/SEI_3869434_Decisao.pdf), quoting item 1.2. Official, summary |
| Quantity | "quantidade e frequência compatíveis com a duração e a finalidade" of the treatment. No day limit stated. | [Anvisa decision 3867482](https://bibliotecadigital.anvisa.gov.br/jspui/bitstream/anvisa/20745/1/SEI_3867482_Decisao.pdf). Official, summary |
| Prescription | "Para as demais classes de medicamentos, pode ser solicitada a prescrição médica, à critério da autoridade sanitária para caracterização do uso próprio" (non-controlled medicines: may be asked for) | [Anvisa vessel manual, section 5.2](https://www.gov.br/anvisa/pt-br/centraisdeconteudo/publicacoes/portos-aeroportos-e-fronteiras/guias-e-manuais/manual_embarcacoes_versao-1-0.pdf/@@display-file/file). Official, summary |
| Unregistered medicines | "A RDC nº 81/2008 permite a importação de bens ou produtos sujeitos à vigilância sanitária, não regularizados, por pessoa física, para uso próprio" | [Anvisa DSI import manual](https://www.gov.br/anvisa/pt-br/centraisdeconteudo/publicacoes/portos-aeroportos-e-fronteiras/guias-e-manuais/manual-anvisa-dsi.pdf/@@display-file/file). Official, summary |
| Draft, not in force | Luggage needs no authorisation. A medicine needs a prescription stating quantity and dose (art. 18). A 3-month cap and availability conditions do not apply to a traveller who shows ongoing treatment. | CP 1.439 text. Official |

### Controlled medicines

| Item | Rule | Source |
|---|---|---|
| Prescription | "É vedado o transporte de medicamentos a base de substâncias, constantes das listas deste Regulamento Técnico e de suas atualizações, por pessoa física, quando de sua chegada ou saída no país, em viagem internacional, sem a devida cópia da prescrição médica." | [Portaria SVS/MS 344/1998, art. 32 § 2º](https://anvisalegis.datalegis.net/action/ActionDatalegis.php?acao=abrirTextoAto&tipo=POR&numeroAto=00000344&seqAto=000&valorAno=1998&orgao=SVS%2FMS&codTipo=&desItem=&desItemFim=&cod_menu=1696&cod_modulo=134&pesquisa=true). Official |
| Quantity | Only people holding a prescription "na quantidade suficiente para o seu uso individual" | [Portaria 6/1999, art. 64](https://anvisalegis.datalegis.net/action/ActionDatalegis.php?acao=abrirTextoAto&tipo=POR&numeroAto=00000006&seqAto=000&valorAno=1999&orgao=SVS%2FMS&codTipo=&desItem=&desItemFim=&cod_menu=1696&cod_modulo=134&pesquisa=true). Official |
| Cannabis products | Prescription and a copy of the Anvisa import authorisation | Anvisa vessel manual |

**Lists:** annex I of Portaria 344/1998 and its updates (lists A1 to F). The current annex was not read, so no medicine is assigned a list here.

### Registry export

| Item | Finding |
|---|---|
| Registrations | [DADOS_ABERTOS_MEDICAMENTOS.csv](https://dados.gov.br/dados/conjuntos-dados/medicamentos-registrados-no-brasil), semicolon delimited, Windows-1252, monthly per its [data dictionary](https://dados.anvisa.gov.br/dados/Documentacao_e_Dicionario_de_Dados_Registros_Validos_Medicamento_V1.pdf) |
| Fields | Product name, active ingredient, registration and process numbers, holder, expiry, regulatory category, therapeutic class. **No prescription status.** |
| Prescription status | The CMED price file [TA_PRECO_MEDICAMENTO.csv](https://dados.anvisa.gov.br/dados/TA_PRECO_MEDICAMENTO.csv) has a stripe value such as "Tarja Vermelha" (search excerpt) |
| Licence | Not confirmed. A mirror lists Creative Commons Attribution. |

### Open
- BR 1: whether to write the carry rule now or after the consultation closes.
- BR 2: `coversUnregistered`. The DSI manual says unregistered products may be imported for own use. Anvisa decisions state that unregistered medicines need prior authorisation. The pharmacist decides which applies to luggage.
- BR 3: the current RDC 81/2008 text was not read directly. Item 1.2 is quoted from Anvisa’s own decisions.
- BR 4: whether the registry and price files can be joined on registration number, and the licence.

### For the maintainer to save
- A sample of both CSV files and their data dictionaries.
- Chapter XII of RDC 81/2008, compiled version.
- The current annex I of Portaria 344/1998.

---

## Summary

| | Taiwan | Switzerland | Brazil |
|---|---|---|---|
| Prescription limit | 2 months without a prescription, up to 6 with one | 1 month | Compatible with treatment, no day figure |
| OTC limit | 12 per kind, 36 in total | 1 month | Same as above |
| Controlled | Prescription, up to 6 months | Up to 30 days, certificate recommended | Copy of prescription |
| Registry gives prescription status | Likely (藥品類別) | Yes (dispensing category) | Only through the price file |
| Readiness | Ready for a pipeline run once a sample is saved | Ready once a sample is saved | Wait for, or plan around, CP 1.439 |

Suggested order: Taiwan, Switzerland, Brazil.
