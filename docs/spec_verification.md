# Verification of doubtful specifications (8 November 2026)

The specification cross-check against the user's register (notebook 00, Section 2.4) and the
twin pairs of notebook 03 (models with an identical specification sheet) pointed to 32 models
whose values looked doubtful. On 8 November 2026 each was checked by hand on the Vietnamese page
the crawl read, on the manufacturer's own specification page for the same model year, and, where
needed, on one third-party source.

**This is a verification, not a correction.** By the user's decision of 8 November 2026 the
dataset keeps the values published on the Vietnamese pages (frozen at the crawl of 30 October
2026); no figure below was written into the dataset. The rule "the Vietnamese page wins over the
register and global figures" (notebook 00, Section 5) stands: Elarus describes the market as the
distributors publish it, and a figure copied in from elsewhere would no longer match the URL
stored next to it. The table records where those published figures differ from the
manufacturers', so that every analysis can state the limitation with its evidence.

In every case below the crawl copied the Vietnamese page correctly. The differences come from
the pages themselves.

## 1. The Vietnamese page differs from the manufacturer (15 models)

| Model | Field | Dataset = VN page | Manufacturer (year) | What happened on the VN page |
|---|---|---|---|---|
| Kawasaki Ninja H2R | torque, weight, seat | 141.7 Nm, 238 kg, 825 mm | 165 Nm, 216 kg kerb, 830 mm (2022) | torque, weight and seat copied from the Ninja H2 |
| Kawasaki KLX230R | weight, seat, tank | 135 kg, 830 mm, 7.5 L | 115 kg kerb, 919 mm, 6.4 L (2023) | KLX230 S values; the page has since been taken down |
| Triumph Tiger 1200 Rally Pro | tank, seat, weight | 30 L, 850 mm, 255 kg | 20 L, 875/895 mm, about 250 kg (2022 gen.) | the GT Explorer sheet reused |
| Triumph Tiger 1200 Rally Explorer | seat | 850 mm | 875/895 mm (2022 gen.) | GT seat height |
| Triumph Tiger 900 GT Pro | torque | 87 Nm | 90 Nm (2024) | 2020–23 figure in the table; the same page's highlights say 90 Nm |
| Triumph Speed Twin 1200 | power | 97 PS | 105 PS (2025) | 2019 launch figure; the same table gives 73.6 kW, the 2021–24 figure |
| Harley-Davidson Low Rider ST | power | 97 HP | 114–115 HP (85 kW), 117 High Output (2025) | dealer page; Harley-Davidson's own Vietnamese page gives 115 HP |
| Harley-Davidson Breakout | power, torque | 94 HP, 171 Nm | 103 HP, 168 Nm, 117 Custom (2025) | old Milwaukee-Eight 114 figures on the dealer page |
| Harley-Davidson Fat Boy | power, torque | 94 HP, 171 Nm | 103 HP, 168 Nm (2025) | as above |
| Harley-Davidson Fat Boy Gray Ghost | power, torque | 94 HP, 166 Nm | 101 HP, 165 Nm (2025) | as above |
| Harley-Davidson Heritage Classic | power, torque, seat | 94 HP, 163 Nm, 680 mm | 91 HP, 156 Nm, 690 mm, 117 Classic (2025) | as above |
| BMW R 1300 GS Adventure | seat | 790 mm | 870/890 mm standard (2025–26) | the page lists the ASA version (790/820) first and the standard version (870/890) second; the crawl took the first |
| Aprilia RSV4 Factory | weight | 202 kg | about 199 kg ready to ride (2021 gen.) | base model's weight; the spec table also names the base model's Sachs fork |
| Ducati Hypermotard V2 SP | weight | 180 kg | 177 kg without fuel (2026) | V2 weight; price on request, so no valuation is affected |
| Yamaha XSR700 | weight | 188 kg | 186 kg wet (2024–25) | small; the VN page could not be loaded on 8 November (database error) |

For the five Harley-Davidson models, the dealer site harleyvietnam.vn (the crawl's specification
source) disagrees with Harley-Davidson's own Vietnamese pages (harley-davidson.com/vn/vi), which
give the 2025 figures. The dealer pages also name the 114 engine while printing the 117's 1923 cc.

## 2. The page mixes two models or two generations (2 models)

| Model | Dataset = VN page | What the page shows |
|---|---|---|
| QJ Motor SRV 600 | 561 cc, 50.5 HP, 53 Nm, 228 kg, 720 mm | the specifications of the four-cylinder SRV 600 V (561 cc) on a page whose address names the V-twin SRV 600 V2 (550 cc, which the register describes); "50.5 mã lực" is probably a kW figure printed as horsepower. Which bike the dealer sells needs asking the dealer. |
| Moto Guzzi V85 TT | 80 HP, 80 Nm | the specification tab gives 80 HP / 80 Nm, the description 76 hp / 82 Nm; the 2021 bike has 76 PS / 82 Nm and the 2024 bike 80 PS / 83 Nm |

## 3. Checked and not errors

| Model | Finding |
|---|---|
| Triumph Rocket 3 GT / R | 320 / 317 kg are wet weights; the register's 294 / 291 kg are dry |
| Voge DS900X | 238 kg is the kerb weight (register 222 kg, close to dry); the seat height (825 mm) comes from Voge's global page, as labelled (`oem_foreign`), because the VN page gives none |
| CFMoto 450MT | 31 kW / 42 Nm is the European figure the VN page uses; 185 kg wet against 175 kg dry |
| BMW R 12 nineT / R 12 S | genuinely identical: 109 hp, 115 Nm, 795 mm, 220 kg on both BMW Vietnam pages |
| Yamaha R7 / XSR700 | the same 835 mm seat on both, as Yamaha publishes |
| Ducati Hypermotard V2 / V2 SP | the same 880 mm seat on both |
| Aprilia Tuono V4 / V4 Factory | identical specifications on the official sheets; the price gap is equipment (Öhlins Smart EC 2.0 on the Factory). The base model's sheet lists "ASC" suspension control by mistake |
| Brixton Cromwell 1200X | the dealer page still lists 288,000,000 VND; plausible for this model abroad, but no second Vietnamese source |

## 4. Effect on the valuation: the Ninja H2R

The H2R has the largest differences among the priced models. As a check, the valuation model of
notebook 03 (Random Forest on the logarithm of the price, 300 trees) was fitted on the other 177
priced models and asked for the H2R twice, with three random seeds. With the page's figures
(141.7 Nm, 238 kg, 825 mm) it predicts 1,170–1,191 M VND, a deviation of +57 to +60 % for the
listed 1,875 M; with the manufacturer's (165 Nm, 216 kg, 830 mm) it predicts 1,126–1,155 M VND,
+62 to +67 %. The lower weight outweighs the higher torque, because the heaviest bikes in the
data are the expensive tourers. Either way the H2R is flagged as priced above its
specifications.

## 5. The register

The user's register agrees with the manufacturers for the Ninja H2R, KLX230R, Tiger 1200 Rally
Pro, Speed Twin 1200, Low Rider ST, Breakout, Fat Boy and Fat Boy Gray Ghost. Two entries were
corrected in the register on 8 November 2026, at the user's request:

- Heritage Classic 2025: 73 kW (99 PS) at 4,600 rpm, 163 Nm at 2,500 rpm and 330 kg running
  order became 68 kW (92 PS) at 5,020 rpm, 156 Nm at 2,750 rpm and 326 kg, as on
  harley-davidson.com/vn/vi (2025 Heritage Classic, read on 8 November).
- Tuono V4 2021 (base): the line "Giảm xóc bán chủ động Öhlins Smart EC 2.0 (ASC): No" was added
  next to the Factory's "Yes", because the official Aprilia sheet gives the base model Sachs
  suspension adjusted by hand. Its Öhlins and electronic-suspension flags are now `no` instead
  of `ns`.

The register is the reference for model years and equipment and a check on specifications, never
their source, so the first correction changes only the cross-check (Heritage Classic power now
agrees, torque no longer does; 1,053 of 1,090 values still agree) and the second only the two
equipment flags. Backup of the register before the edit: `data/backup/2026-11-08_register/`.

## Sources read

- kawasaki-motors.vn: ninja-h2r/2022-ninja-h2r, ninja-h2/2022-ninja-h2-carbon, klx230r/2023-klx230r (not found), klx230/2023-klx230-s (not found); kawasaki.com US specification sheets 2022 Ninja H2R, 2023 KLX230R, 2023 KLX230 S ABS; kawasaki.com.au 2024 Ninja H2R
- triumph-motorcycles.com.vn: tiger-1200-rally-pro, tiger-1200-gt-explorer, tiger-1200-rally-explorer, tiger-900-gt-pro, tiger-900-gt, speed-twin-1200, speed-twin-1200-rs, rocket-3-gt, rocket-3-r; triumphmotorcycles.co.uk Tiger 1200 family page; motorcycle.com specifications (2022 Tiger 1200 Rally Pro, 2024 Tiger 900 GT Pro)
- harleyvietnam.vn showroom pages of the six Harley-Davidson models; harley-davidson.com /vn/vi and /gb/en 2025 model pages
- bmw-motorcycles.vn technical-data pages of the R 1300 GS Adventure, R 12 nineT and R 12 S; torquepedia.com (R 1300 GS Adventure 2025)
- motoplexsaigon.com: aprilia-rsv4-base, aprilia-rsv4-factory, moto-guzzi-v85-tt; moto.it and motorcycle.com (RSV4 2021); motorradonline.de (V85 TT generations)
- ducatiasiapacific.com/vietnam: hypermotard-v2, hypermotard-v2-sp; cyclenews.com and torquepedia.com (Hypermotard V2 2026)
- mforcevn.com: voge-ds900x, qjmotor-srv-600-v2, cfmoto-450mt, brixton-cromwell-1200x; 1000ps.com (DS900X, SRV 600 V, SRV 600 V2, RSV4)
- yamahamotorsports.com 2025 XSR700 specifications (the revzoneyamaha-motor.com.vn pages returned a database error)
- The official Aprilia Tuono V4 and V4 Factory specification sheets supplied by the user

Some figures come from search-result summaries of official pages that could not be opened
(Triumph 2024 model pages, BMW global pages, Yamaha Australia, CFMoto Australia). They are used
only to confirm a direction, never as the sole evidence for a row of Section 1.
