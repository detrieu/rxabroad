# Country brief: Indonesia and Greece

Researched 2026-12-11, corrected 2026-12-12. This brief collects sources for ruling on `research/proposals/ID.csv`, `research/proposals/GR.csv` and the "Not shown yet" rows of `research/carry-rules-rulings.md`. It records what each source says. Nothing here is ruled, and nothing has been entered into the data.

Sources are rated as follows:
- **Official:** the relevant passage was read in a government or regulator document.
- **Official, summary:** a regulator's own web page summarising the rule. The underlying regulation was not read.
- **Secondary:** a foreign government, a travel guide or the press. Use these for leads only.

---

## Indonesia (ID)

### Carry rules (BPOM)

The limits are in [Peraturan BPOM 28/2023, Annex III](https://standar-otskk.pom.go.id/storage/uploads/fca3dad9-0694-4e53-af49-d48e7910f1f7/PerBPOM-No.-28-tahun-2023.pdf) (official), which amends 27/2022. The annex is titled "Batasan jumlah barang impor tanpa izin edar melalui jalur khusus" (limits on imported goods without Indonesian marketing authorization, through the special channel).

| Item | Rule for passengers | Source |
|---|---|---|
| Tablets, capsules and other solids | "30 pcs per orang untuk setiap jenis/item produk" (30 per person for each product), or the prescribed amount | Annex III |
| Creams, liquids, aerosols | "3 pcs per orang untuk setiap jenis/item produk" (3 per person for each product), or the prescribed amount | Annex III |
| With a prescription | "Sesuai dengan resep dokter untuk kebutuhan maksimal 90 Hari pengobatan" (as prescribed, up to 90 days of treatment) | Annex III |
| Permit | "Tidak memerlukan izin" (none needed for personal use) | [BPOM SAS page](https://sertifikasicdob.pom.go.id/wasdisobat/sas/), official, summary |
| Psychotropics | Foreign nationals only, with a doctor's prescription, up to 60 days. Carried in person only, not posted. | SAS page; [BPOM news, 18 Jul 2026](https://wasdisobat.pom.go.id/berita/perkuat-pengawasan-obat-dan-makanan-jalur-pribadi-bpom-jajaki-digitalisasi-dan-sinkronisasi-lintas-sektor) ("2 bulan", 2 months) |
| Narcotics | "Tidak diperbolehkan dibawa dari luar negeri" (may not be brought from abroad) | SAS page; BPOM news |
| Prescription | From a doctor in the country of origin. Only the English version of the SAS page adds "written in English". | SAS page |

**Open points for the ruling:**
1. **The psychotropic limit.** Two BPOM pages say 60 days or 2 months, the newer one dated July 2026. A [news article from October 2024](https://news.ddtc.co.id/berita/nasional/1806003/penumpang-bawa-obat-dan-makanan-dari-luar-negeri-begini-ketentuannya) quoting BPOM's social media says 90 days. Annex III has no separate line for psychotropics or narcotics.
2. **The OTC default.** The limit is a count per product, which `maxDays` can't hold. Should the rule `text` carry it, with `maxDays` left empty?
3. **Unregistered medicines.** Annex III applies to goods without Indonesian marketing authorization, which points to `coversUnregistered` being yes.
4. **A possible conflict on narcotics.** A search excerpt of the Indonesian embassy in Copenhagen's page described narcotic medicines being allowed when declared with a doctor's letter. The page wouldn't load for a full read. BPOM's pages say they aren't allowed.

### Controlled classes for our medicines

Classes come from the lists in the Ministry of Health classification regulations:
- **Narcotics:** [Permenkes 15/2025](https://jdih.kemkes.go.id/storage/documents/pdfs/2025permenkes015.pdf), set 21 Nov 2025, promulgated 28 Nov 2025 (Berita Negara 2025 No. 989).
- **Psychotropics:** [Permenkes 14/2025](https://jdih.kemkes.go.id/storage/documents/pdfs/2025permenkes014.pdf), set 21 Nov 2025, promulgated 28 Nov 2025.

Both PDFs on the ministry's legal database carry a "RANCANGAN" (draft) header but also print the signature and promulgation details. A search excerpt of the ministry's listing marks 14/2025 as in force. Confirm the status of 15/2025.

| Our medicine | Indonesian class | Line in the regulation | What BPOM's carry rule means for it |
|---|---|---|---|
| Amphetamine / Dextroamphetamine | Narcotic, Group I | "53. AMFETAMINA", "54. DEKSAMFETAMINA" (15/2025, list A) | Narcotics may not be brought in |
| Hydrocodone / Paracetamol | Narcotic, Group II | "33. HIDROKODONA" (15/2025, list B) | Narcotics may not be brought in |
| Oxycodone | Narcotic, Group II | "68. OKSIKODONA" (15/2025, list B) | Narcotics may not be brought in |
| Codeine (not one of our 82 medicines) | Narcotic, Group III | "5. KODEINA" (15/2025, list C) | Narcotics may not be brought in |
| Methylphenidate | Psychotropic, Group II | "2. METILFENIDAT" (14/2025, list B) | Foreign nationals only, prescription, up to 60 days |
| Alprazolam | Psychotropic, Group IV | "2. ALPRAZOLAM" (14/2025, list D) | Foreign nationals only, prescription, up to 60 days |
| Tramadol | Not found in either list. BPOM names it under "Obat Obat Tertentu" (specific medicines). | [BPOM Jakarta FAQ](https://jakkonek.bbpomjakarta.app/wp-content/uploads/2025/02/FAQ-Lartas-BPOM-2024.pdf), official | May not be posted. No separate rule found for carrying it. |
| Dextromethorphan | Also named under "Obat Obat Tertentu" | Same FAQ | May not be posted. No separate rule found for carrying it. |
| Pseudoephedrine | Not in either list | none | Possibly a pharmaceutical precursor (prekursor farmasi). I didn't find a source for that. |

The SAS page links its own psychotropic and narcotic lists on Google Drive. Those weren't read.

---

## Greece (GR)

Few official sources turned up. Greece publishes no page for travellers on bringing in medicines that I could find. The official contacts are the main lead.

### Carry rules

| Item | Rule | Source |
|---|---|---|
| Documents | Carry a doctor's letter "stating the quantity required during your stay". Keep medicines in the original container with the prescription label. The prescription name must match the passport. | [UK FCDO travel advice, Greece health](https://www.gov.uk/foreign-travel-advice/greece/health), secondary (foreign government) |
| Controlled medicines | Contact OKANA, Greece's Organisation Against Drugs. | Same page |
| Official contact | Greek National Organisation for Medicines (EOF), clearance@eof.gr, +30 213 2040 395 or 285, weekdays 1pm to 2pm. | Same page |
| Quantity | "Up to five different prescribed medicines", "no more than two boxes of each". No source is cited, and no official source was found. | [Which?, Jul 2024](https://www.which.co.uk/reviews/travel-health/article/how-to-travel-with-your-medication-legally-and-safely-aBT8I3o3iWIw), secondary |
| Codeine | "A controlled substance in Greece and a doctor's prescription is needed in all cases." No source is cited. | Which?, secondary |

**Not found:**
- The Greek customs travellers' booklet ([AADE](https://www.aade.gr/sites/default/files/2021-02/03_booklet.pdf)) refused automated access (403). It should be read by hand.
- I found no EOF page on personal import by travellers.
- I found no official statement on whether Greece accepts the Schengen certificate (Article 75) for controlled medicines.

**Suggested route to a ruling:** email EOF at clearance@eof.gr and ask for the personal-import rule in writing, including quantity and controlled medicines. A written EOF reply can be the `source` for the carry rules.

### Controlled classes for our medicines

Greece lists controlled substances in Tables A to Δ of Law 3459/2006, as amended by Law 4139/2013. The Ministry of Health updated the tables in March 2025 ([OENET notice](https://www.oenet.gr/%CF%84%CE%B5%CE%BB%CE%B5%CF%85%CF%84%CE%B1%CE%AF%CE%B1-%CE%BD%CE%AD%CE%B1/%CF%86%CE%AC%CF%81%CE%BC%CE%B1%CE%BA%CE%B1/item/122638-yp-ygeias-epikairopoiimenoi-pinakes-narkwtikwn-ousiwn)).

The consolidated table PDF published on the agriculture ministry's site (October 2024 update) refused automated access. A search excerpt of it placed:
- codeine in Table Γ;
- alprazolam and tramadol in Table Δ.

These come from an excerpt, not a reading of the document, so they are leads only. Methylphenidate, amphetamine, oxycodone and hydrocodone weren't found in any result.

**For a ruling:** read the March 2025 tables by hand, or ask EOF.

---

## Summary of what each sheet needs

| Sheet | Indonesia | Greece |
|---|---|---|
| Rx default | 90 days with a prescription (Annex III). Settle point 3. | No official source yet. Needs an EOF reply. |
| OTC default | 30 pcs or 3 pcs per product. Settle point 2. | No official source yet. |
| Controlled | Narcotics: not allowed. Psychotropics: foreign nationals only, with a prescription. Settle point 1 (60 or 90 days) and point 4. | Contact OKANA or EOF. Tables need reading. |
| Medicine statuses (`ID.csv`, `GR.csv`) | Amphetamine, hydrocodone and oxycodone are narcotics. Methylphenidate and alprazolam are psychotropics. Tramadol and dextromethorphan are "specific medicines". Pseudoephedrine is unconfirmed. The rest of the list was not checked. | None sourced yet. |

Only the medicines named above were looked up. The others stay "Status unknown" until each has a source and a ruling.
