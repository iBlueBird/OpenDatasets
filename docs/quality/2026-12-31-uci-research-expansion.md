# 2026-12-31 research dataset expansion — source review

Review date: 2026-12-30 UTC (2026-12-31 Bangladesh local time).

This metadata-only batch adds 100 records to the 1,550-record baseline at `d27dcdb3405c7768d5827c91bb2240e2c72d3b22`. The expected result is 1,650 canonical records. No existing dataset record, UI, search algorithm, SDK, API contract, or release workflow is changed. The CI report writers use compact JSON serialization to keep the existing combined 2 MiB audit artifact guard intact; report content and validation rules are unchanged.

## Evidence and scope

- Reviewed official UCI dataset detail API responses and dataset-specific landing pages; all 100 selected pages explicitly declare CC BY 4.0. The stated license is not independent legal clearance for upstream material, participant data or downstream use.
- 95 DataCite dataset DOI registrations match the specific UCI record ID; five related publication/source DOI registrations were checked via DataCite or Crossref. Those five are identified as related references, not as canonical UCI-distribution DOIs.
- Titles, tasks, descriptions and modalities were reviewed against source metadata; positive sample counts use the source API instance count (not a raw-file recount). Counts with unclear or absent source values are omitted or expressed in source-appropriate units. No file sizes, split counts or scientific performance are invented.
- Catalog metadata review only: raw data, exact sample overlap, privacy/consent, access rights, bias, label fidelity and scientific validity are outside the validation scope. Biomedical and biometric data are not established as deployment-ready. Older benchmarks are retained for historical research relevance, not asserted to be newly published.
- The candidate pool was screened against existing IDs, UCI IDs, normalized titles, DOI values and the incremental semantic duplicate engine. Excluded likely aliases, alternative representations of already-cataloged data, ambiguous source relationships and incomplete licenses. In particular, the older Parkinson spiral cohort was excluded because it appears potentially related to the existing larger cohort.

## Duplicate review

Incremental screening evaluated 44,960 candidate pairs involving these 100 additions; zero high-confidence matches and zero exact/confirmed duplicates. 4 medium and 7 low advisories were identified by the tool as legitimate related/subset signals, not proof of independent samples. Retained distinct cohorts, modalities, sources or annual collections as follows:

- AAAI 2013/2014 and ICMLA 2014 are separate conference/year corpora; optical and pen-based digits use different representations and acquisition protocols; Vicon and EMG use distinct modalities and may share subjects; UJIIndoorLoc-Mag is magnetic-field based, unlike the Wi-Fi benchmark.
- Iris is a morphology benchmark, whereas Plants is a plant geographic-distribution dataset. Chess endgame rules differ; the two gas sensor experiments use different mixture/flow protocols; general image-region attributes differ from skin segmentation; promoter and splice-junction sequences describe different prediction targets; student academic performance sources differ (Portuguese school records versus a distinct collection). Relatedness is not a claim of disjoint participants or raw records.

## Modalities (nonexclusive)

| Modality | Additions |
|---|---:|
| tabular | 69 |
| time-series | 22 |
| sensor | 15 |
| nlp | 14 |
| vision | 3 |
| audio | 2 |
| 3d | 1 |

## Source evidence index

| UCI ID | Dataset | Registry DOI | DOI scope |
|---:|---|---|---|
| [773](https://archive.ics.uci.edu/api/dataset?id=773) | [DeFungi](https://archive.ics.uci.edu/dataset/773/defungi) | [10.48550/arxiv.2109.07322](https://doi.org/10.48550/arxiv.2109.07322) | Related source or publication |
| [913](https://archive.ics.uci.edu/api/dataset?id=913) | [Forty Soybean Cultivars from Subsequent Harvests](https://archive.ics.uci.edu/dataset/913/forty+soybean+cultivars+from+subsequent+harvests) | [10.46420/taes.e230005](https://doi.org/10.46420/taes.e230005) | Related source or publication |
| [799](https://archive.ics.uci.edu/api/dataset?id=799) | [Single Elder Home Monitoring: Gas and Position](https://archive.ics.uci.edu/dataset/799/single+elder+home+monitoring+gas+and+position) | [10.24432/C5762W](https://doi.org/10.24432/C5762W) | UCI dataset |
| [733](https://archive.ics.uci.edu/api/dataset?id=733) | [Water Quality Prediction](https://archive.ics.uci.edu/dataset/733/water+quality+prediction-1) | [10.1145/3339823](https://doi.org/10.1145/3339823) | Related source or publication |
| [611](https://archive.ics.uci.edu/api/dataset?id=611) | [Hierarchical Sales Data](https://archive.ics.uci.edu/dataset/611/hierarchical+sales+data) | [10.17632/njdkntcpc9.1](https://doi.org/10.17632/njdkntcpc9.1) | Related source or publication |
| [482](https://archive.ics.uci.edu/api/dataset?id=482) | [Parking Birmingham](https://archive.ics.uci.edu/dataset/482/parking+birmingham) | [10.24432/C51K5Z](https://doi.org/10.24432/C51K5Z) | UCI dataset |
| [343](https://archive.ics.uci.edu/api/dataset?id=343) | [UJIIndoorLoc-Mag](https://archive.ics.uci.edu/dataset/343/ujiindoorloc+mag) | [10.24432/C5D311](https://doi.org/10.24432/C5D311) | UCI dataset |
| [322](https://archive.ics.uci.edu/api/dataset?id=322) | [Gas sensor array under dynamic gas mixtures](https://archive.ics.uci.edu/dataset/322/gas+sensor+array+under+dynamic+gas+mixtures) | [10.24432/C5WP4C](https://doi.org/10.24432/C5WP4C) | UCI dataset |
| [278](https://archive.ics.uci.edu/api/dataset?id=278) | [EMG dataset in Lower Limb](https://archive.ics.uci.edu/dataset/278/emg+dataset+in+lower+limb) | [10.24432/C5ZW3P](https://doi.org/10.24432/C5ZW3P) | UCI dataset |
| [245](https://archive.ics.uci.edu/api/dataset?id=245) | [Daphnet Freezing of Gait](https://archive.ics.uci.edu/dataset/245/daphnet+freezing+of+gait) | [10.24432/C56K78](https://doi.org/10.24432/C56K78) | UCI dataset |
| [214](https://archive.ics.uci.edu/api/dataset?id=214) | [Vicon Physical Action Data Set](https://archive.ics.uci.edu/dataset/214/vicon+physical+action+data+set) | [10.24432/C5MG7Z](https://doi.org/10.24432/C5MG7Z) | UCI dataset |
| [195](https://archive.ics.uci.edu/api/dataset?id=195) | [Spoken Arabic Digit](https://archive.ics.uci.edu/dataset/195/spoken+arabic+digit) | [10.24432/C52C9Q](https://doi.org/10.24432/C52C9Q) | UCI dataset |
| [184](https://archive.ics.uci.edu/api/dataset?id=184) | [Acute Inflammations](https://archive.ics.uci.edu/dataset/184/acute+inflammations) | [10.24432/C5V59S](https://doi.org/10.24432/C5V59S) | UCI dataset |
| [157](https://archive.ics.uci.edu/api/dataset?id=157) | [Dodgers Loop Sensor](https://archive.ics.uci.edu/dataset/157/dodgers+loop+sensor) | [10.24432/C51P50](https://doi.org/10.24432/C51P50) | UCI dataset |
| [156](https://archive.ics.uci.edu/api/dataset?id=156) | [CalIt2 Building People Counts](https://archive.ics.uci.edu/dataset/156/calit2+building+people+counts) | [10.24432/C5NG78](https://doi.org/10.24432/C5NG78) | UCI dataset |
| [136](https://archive.ics.uci.edu/api/dataset?id=136) | [Pseudo Periodic Synthetic Time Series](https://archive.ics.uci.edu/dataset/136/pseudo+periodic+synthetic+time+series) | [10.24432/C5VS43](https://doi.org/10.24432/C5VS43) | UCI dataset |
| [135](https://archive.ics.uci.edu/api/dataset?id=135) | [Pioneer-1 Mobile Robot Data](https://archive.ics.uci.edu/dataset/135/pioneer+1+mobile+robot+data) | [10.24432/C5BS5T](https://doi.org/10.24432/C5BS5T) | UCI dataset |
| [131](https://archive.ics.uci.edu/api/dataset?id=131) | [M. Tuberculosis Genes](https://archive.ics.uci.edu/dataset/131/m+tuberculosis+genes) | [10.24432/C5RW3T](https://doi.org/10.24432/C5RW3T) | UCI dataset |
| [124](https://archive.ics.uci.edu/api/dataset?id=124) | [CMU Face Images](https://archive.ics.uci.edu/dataset/124/cmu+face+images) | [10.24432/C5JC79](https://doi.org/10.24432/C5JC79) | UCI dataset |
| [122](https://archive.ics.uci.edu/api/dataset?id=122) | [El Nino](https://archive.ics.uci.edu/dataset/122/el+nino) | [10.24432/C5WG62](https://doi.org/10.24432/C5WG62) | UCI dataset |
| [121](https://archive.ics.uci.edu/api/dataset?id=121) | [EEG Database](https://archive.ics.uci.edu/dataset/121/eeg+database) | [10.24432/C5TS3D](https://doi.org/10.24432/C5TS3D) | UCI dataset |
| [95](https://archive.ics.uci.edu/api/dataset?id=95) | [SPECT Heart](https://archive.ics.uci.edu/dataset/95/spect+heart) | [10.24432/C5P304](https://doi.org/10.24432/C5P304) | UCI dataset |
| [89](https://archive.ics.uci.edu/api/dataset?id=89) | [Solar Flare](https://archive.ics.uci.edu/dataset/89/solar+flare) | [10.24432/C5530G](https://doi.org/10.24432/C5530G) | UCI dataset |
| [87](https://archive.ics.uci.edu/api/dataset?id=87) | [Servo](https://archive.ics.uci.edu/dataset/87/servo) | [10.24432/C5Q30F](https://doi.org/10.24432/C5Q30F) | UCI dataset |
| [86](https://archive.ics.uci.edu/api/dataset?id=86) | [Quadruped Mammals](https://archive.ics.uci.edu/dataset/86/quadruped+mammals) | [10.24432/C5860F](https://doi.org/10.24432/C5860F) | UCI dataset |
| [83](https://archive.ics.uci.edu/api/dataset?id=83) | [Primary Tumor](https://archive.ics.uci.edu/dataset/83/primary+tumor) | [10.24432/C5WK5Q](https://doi.org/10.24432/C5WK5Q) | UCI dataset |
| [82](https://archive.ics.uci.edu/api/dataset?id=82) | [Post-Operative Patient](https://archive.ics.uci.edu/dataset/82/post+operative+patient) | [10.24432/C5DG6Q](https://doi.org/10.24432/C5DG6Q) | UCI dataset |
| [81](https://archive.ics.uci.edu/api/dataset?id=81) | [Pen-Based Recognition of Handwritten Digits](https://archive.ics.uci.edu/dataset/81/pen+based+recognition+of+handwritten+digits) | [10.24432/C5MG6K](https://doi.org/10.24432/C5MG6K) | UCI dataset |
| [80](https://archive.ics.uci.edu/api/dataset?id=80) | [Optical Recognition of Handwritten Digits](https://archive.ics.uci.edu/dataset/80/optical+recognition+of+handwritten+digits) | [10.24432/C50P49](https://doi.org/10.24432/C50P49) | UCI dataset |
| [78](https://archive.ics.uci.edu/api/dataset?id=78) | [Page Blocks Classification](https://archive.ics.uci.edu/dataset/78/page+blocks+classification) | [10.24432/C5J590](https://doi.org/10.24432/C5J590) | UCI dataset |
| [72](https://archive.ics.uci.edu/api/dataset?id=72) | [Multiple Features](https://archive.ics.uci.edu/dataset/72/multiple+features) | [10.24432/C5HC70](https://doi.org/10.24432/C5HC70) | UCI dataset |
| [69](https://archive.ics.uci.edu/api/dataset?id=69) | [Molecular Biology (Splice-junction Gene Sequences)](https://archive.ics.uci.edu/dataset/69/molecular+biology+splice+junction+gene+sequences) | [10.24432/C5M888](https://doi.org/10.24432/C5M888) | UCI dataset |
| [68](https://archive.ics.uci.edu/api/dataset?id=68) | [Molecular Biology (Protein Secondary Structure)](https://archive.ics.uci.edu/dataset/68/molecular+biology+protein+secondary+structure) | [10.24432/C5SP4F](https://doi.org/10.24432/C5SP4F) | UCI dataset |
| [67](https://archive.ics.uci.edu/api/dataset?id=67) | [Molecular Biology (Promoter Gene Sequences)](https://archive.ics.uci.edu/dataset/67/molecular+biology+promoter+gene+sequences) | [10.24432/C5S01D](https://doi.org/10.24432/C5S01D) | UCI dataset |
| [50](https://archive.ics.uci.edu/api/dataset?id=50) | [Image Segmentation](https://archive.ics.uci.edu/dataset/50/image+segmentation) | [10.24432/C5GP4N](https://doi.org/10.24432/C5GP4N) | UCI dataset |
| [47](https://archive.ics.uci.edu/api/dataset?id=47) | [Horse Colic](https://archive.ics.uci.edu/dataset/47/horse+colic) | [10.24432/C58W23](https://doi.org/10.24432/C58W23) | UCI dataset |
| [43](https://archive.ics.uci.edu/api/dataset?id=43) | [Haberman's Survival](https://archive.ics.uci.edu/dataset/43/haberman+s+survival) | [10.24432/C5XK51](https://doi.org/10.24432/C5XK51) | UCI dataset |
| [39](https://archive.ics.uci.edu/api/dataset?id=39) | [Ecoli](https://archive.ics.uci.edu/dataset/39/ecoli) | [10.24432/C5388M](https://doi.org/10.24432/C5388M) | UCI dataset |
| [38](https://archive.ics.uci.edu/api/dataset?id=38) | [Echocardiogram](https://archive.ics.uci.edu/dataset/38/echocardiogram) | [10.24432/C5QW24](https://doi.org/10.24432/C5QW24) | UCI dataset |
| [34](https://archive.ics.uci.edu/api/dataset?id=34) | [Diabetes](https://archive.ics.uci.edu/dataset/34/diabetes) | [10.24432/C5T59G](https://doi.org/10.24432/C5T59G) | UCI dataset |
| [33](https://archive.ics.uci.edu/api/dataset?id=33) | [Dermatology](https://archive.ics.uci.edu/dataset/33/dermatology) | [10.24432/C5FK5P](https://doi.org/10.24432/C5FK5P) | UCI dataset |
| [32](https://archive.ics.uci.edu/api/dataset?id=32) | [Cylinder Bands](https://archive.ics.uci.edu/dataset/32/cylinder+bands) | [10.24432/C50C7B](https://doi.org/10.24432/C50C7B) | UCI dataset |
| [30](https://archive.ics.uci.edu/api/dataset?id=30) | [Contraceptive Method Choice](https://archive.ics.uci.edu/dataset/30/contraceptive+method+choice) | [10.24432/C59W2D](https://doi.org/10.24432/C59W2D) | UCI dataset |
| [18](https://archive.ics.uci.edu/api/dataset?id=18) | [Pittsburgh Bridges](https://archive.ics.uci.edu/dataset/18/pittsburgh+bridges) | [10.24432/C5RP5H](https://doi.org/10.24432/C5RP5H) | UCI dataset |
| [6](https://archive.ics.uci.edu/api/dataset?id=6) | [Artificial Characters](https://archive.ics.uci.edu/dataset/6/artificial+characters) | [10.24432/C5303Z](https://doi.org/10.24432/C5303Z) | UCI dataset |
| [5](https://archive.ics.uci.edu/api/dataset?id=5) | [Arrhythmia](https://archive.ics.uci.edu/dataset/5/arrhythmia) | [10.24432/C5BS32](https://doi.org/10.24432/C5BS32) | UCI dataset |
| [967](https://archive.ics.uci.edu/api/dataset?id=967) | [PhiUSIIL Phishing URL (Website)](https://archive.ics.uci.edu/dataset/967/phiusiil+phishing+url+dataset) | [10.1016/j.cose.2023.103545](https://doi.org/10.1016/j.cose.2023.103545) | Related source or publication |
| [860](https://archive.ics.uci.edu/api/dataset?id=860) | [REJAFADA](https://archive.ics.uci.edu/dataset/860/rejafada) | [10.24432/C5HG8D](https://doi.org/10.24432/C5HG8D) | UCI dataset |
| [467](https://archive.ics.uci.edu/api/dataset?id=467) | [Student Academics Performance](https://archive.ics.uci.edu/dataset/467/student+academics+performance) | [10.24432/C50W30](https://doi.org/10.24432/C50W30) | UCI dataset |
| [415](https://archive.ics.uci.edu/api/dataset?id=415) | [DSRC Vehicle Communications](https://archive.ics.uci.edu/dataset/415/dsrc+vehicle+communications) | [10.24432/C5R615](https://doi.org/10.24432/C5R615) | UCI dataset |
| [376](https://archive.ics.uci.edu/api/dataset?id=376) | [KDC-4007 dataset Collection](https://archive.ics.uci.edu/dataset/376/kdc+4007+dataset+collection) | [10.24432/C5X021](https://doi.org/10.24432/C5X021) | UCI dataset |
| [354](https://archive.ics.uci.edu/api/dataset?id=354) | [GPS Trajectories](https://archive.ics.uci.edu/dataset/354/gps+trajectories) | [10.24432/C54S5Z](https://doi.org/10.24432/C54S5Z) | UCI dataset |
| [330](https://archive.ics.uci.edu/api/dataset?id=330) | [HIV-1 protease cleavage](https://archive.ics.uci.edu/dataset/330/hiv+1+protease+cleavage) | [10.24432/C5H03P](https://doi.org/10.24432/C5H03P) | UCI dataset |
| [323](https://archive.ics.uci.edu/api/dataset?id=323) | [microblogPCU](https://archive.ics.uci.edu/dataset/323/microblogpcu) | [10.24432/C5JG8Q](https://doi.org/10.24432/C5JG8Q) | UCI dataset |
| [307](https://archive.ics.uci.edu/api/dataset?id=307) | [AAAI 2014 Accepted Papers](https://archive.ics.uci.edu/dataset/307/aaai+2014+accepted+papers) | [10.24432/C5S31F](https://doi.org/10.24432/C5S31F) | UCI dataset |
| [269](https://archive.ics.uci.edu/api/dataset?id=269) | [YouTube Multiview Video Games Dataset](https://archive.ics.uci.edu/dataset/269/youtube+multiview+video+games+dataset) | [10.24432/C5MC7X](https://doi.org/10.24432/C5MC7X) | UCI dataset |
| [257](https://archive.ics.uci.edu/api/dataset?id=257) | [User Knowledge Modeling](https://archive.ics.uci.edu/dataset/257/user+knowledge+modeling) | [10.24432/C5231X](https://doi.org/10.24432/C5231X) | UCI dataset |
| [255](https://archive.ics.uci.edu/api/dataset?id=255) | [BLOGGER](https://archive.ics.uci.edu/dataset/255/blogger) | [10.24432/C5HK6P](https://doi.org/10.24432/C5HK6P) | UCI dataset |
| [244](https://archive.ics.uci.edu/api/dataset?id=244) | [Fertility](https://archive.ics.uci.edu/dataset/244/fertility) | [10.24432/C5Z01Z](https://doi.org/10.24432/C5Z01Z) | UCI dataset |
| [238](https://archive.ics.uci.edu/api/dataset?id=238) | [QtyT40I10D100K](https://archive.ics.uci.edu/dataset/238/qtyt40i10d100k) | [10.24432/C5360W](https://doi.org/10.24432/C5360W) | UCI dataset |
| [232](https://archive.ics.uci.edu/api/dataset?id=232) | [Restaurant & consumer data](https://archive.ics.uci.edu/dataset/232/restaurant+consumer+data) | [10.24432/C5DP41](https://doi.org/10.24432/C5DP41) | UCI dataset |
| [227](https://archive.ics.uci.edu/api/dataset?id=227) | [Nomao](https://archive.ics.uci.edu/dataset/227/nomao) | [10.24432/C53G79](https://doi.org/10.24432/C53G79) | UCI dataset |
| [223](https://archive.ics.uci.edu/api/dataset?id=223) | [YouTube Comedy Slam Preference Data](https://archive.ics.uci.edu/dataset/223/youtube+comedy+slam+preference+data) | [10.24432/C5102Z](https://doi.org/10.24432/C5102Z) | UCI dataset |
| [219](https://archive.ics.uci.edu/api/dataset?id=219) | [DBWorld e-mails](https://archive.ics.uci.edu/dataset/219/dbworld+e+mails) | [10.24432/C5589M](https://doi.org/10.24432/C5589M) | UCI dataset |
| [218](https://archive.ics.uci.edu/api/dataset?id=218) | [Farm Ads](https://archive.ics.uci.edu/dataset/218/farm+ads) | [10.24432/C5ZC8D](https://doi.org/10.24432/C5ZC8D) | UCI dataset |
| [217](https://archive.ics.uci.edu/api/dataset?id=217) | [Reuter_50_50](https://archive.ics.uci.edu/dataset/217/reuter+50+50) | [10.24432/C5DS42](https://doi.org/10.24432/C5DS42) | UCI dataset |
| [215](https://archive.ics.uci.edu/api/dataset?id=215) | [Amazon Commerce Reviews](https://archive.ics.uci.edu/dataset/215/amazon+commerce+reviews+set) | [10.24432/C55C88](https://doi.org/10.24432/C55C88) | UCI dataset |
| [210](https://archive.ics.uci.edu/api/dataset?id=210) | [Record Linkage Comparison Patterns](https://archive.ics.uci.edu/dataset/210/record+linkage+comparison+patterns) | [10.24432/C51K6B](https://doi.org/10.24432/C51K6B) | UCI dataset |
| [205](https://archive.ics.uci.edu/api/dataset?id=205) | [OpinRank Review Dataset](https://archive.ics.uci.edu/dataset/205/opinrank+review+dataset) | [10.24432/C5QW4W](https://doi.org/10.24432/C5QW4W) | UCI dataset |
| [203](https://archive.ics.uci.edu/api/dataset?id=203) | [Year Prediction MSD](https://archive.ics.uci.edu/dataset/203/yearpredictionmsd) | [10.24432/C50K61](https://doi.org/10.24432/C50K61) | UCI dataset |
| [197](https://archive.ics.uci.edu/api/dataset?id=197) | [AutoUniv](https://archive.ics.uci.edu/dataset/197/autouniv) | [10.24432/C5690V](https://doi.org/10.24432/C5690V) | UCI dataset |
| [191](https://archive.ics.uci.edu/api/dataset?id=191) | [Opinosis Opinion / Review](https://archive.ics.uci.edu/dataset/191/opinosis+opinion+frasl+review) | [10.24432/C5K607](https://doi.org/10.24432/C5K607) | UCI dataset |
| [187](https://archive.ics.uci.edu/api/dataset?id=187) | [URL Reputation](https://archive.ics.uci.edu/dataset/187/url+reputation) | [10.24432/C5H89Q](https://doi.org/10.24432/C5H89Q) | UCI dataset |
| [180](https://archive.ics.uci.edu/api/dataset?id=180) | [Plants](https://archive.ics.uci.edu/dataset/180/plants) | [10.24432/C5HS40](https://doi.org/10.24432/C5HS40) | UCI dataset |
| [171](https://archive.ics.uci.edu/api/dataset?id=171) | [Madelon](https://archive.ics.uci.edu/dataset/171/madelon) | [10.24432/C5602H](https://doi.org/10.24432/C5602H) | UCI dataset |
| [150](https://archive.ics.uci.edu/api/dataset?id=150) | [Connectionist Bench (Nettalk Corpus)](https://archive.ics.uci.edu/dataset/150/connectionist+bench+nettalk+corpus) | [10.24432/C5VP6T](https://doi.org/10.24432/C5VP6T) | UCI dataset |
| [140](https://archive.ics.uci.edu/api/dataset?id=140) | [Syskill and Webert Web Page Ratings](https://archive.ics.uci.edu/dataset/140/syskill+and+webert+web+page+ratings) | [10.24432/C5Z88C](https://doi.org/10.24432/C5Z88C) | UCI dataset |
| [134](https://archive.ics.uci.edu/api/dataset?id=134) | [NSF Research Award Abstracts 1990-2003](https://archive.ics.uci.edu/dataset/134/nsf+research+award+abstracts+1990+2003) | [10.24432/C55C9N](https://doi.org/10.24432/C55C9N) | UCI dataset |
| [133](https://archive.ics.uci.edu/api/dataset?id=133) | [MSNBC.com Anonymous Web Data](https://archive.ics.uci.edu/dataset/133/msnbc+com+anonymous+web+data) | [10.24432/C5390X](https://doi.org/10.24432/C5390X) | UCI dataset |
| [132](https://archive.ics.uci.edu/api/dataset?id=132) | [Movie](https://archive.ics.uci.edu/dataset/132/movie) | [10.24432/C5SW2R](https://doi.org/10.24432/C5SW2R) | UCI dataset |
| [129](https://archive.ics.uci.edu/api/dataset?id=129) | [KDD Cup 1998](https://archive.ics.uci.edu/dataset/129/kdd+cup+1998+data) | [10.24432/C5401H](https://doi.org/10.24432/C5401H) | UCI dataset |
| [126](https://archive.ics.uci.edu/api/dataset?id=126) | [Internet Usage Data](https://archive.ics.uci.edu/dataset/126/internet+usage+data) | [10.24432/C5Q60G](https://doi.org/10.24432/C5Q60G) | UCI dataset |
| [125](https://archive.ics.uci.edu/api/dataset?id=125) | [Insurance Company Benchmark (COIL 2000)](https://archive.ics.uci.edu/dataset/125/insurance+company+benchmark+coil+2000) | [10.24432/C5630S](https://doi.org/10.24432/C5630S) | UCI dataset |
| [120](https://archive.ics.uci.edu/api/dataset?id=120) | [E. Coli Genes](https://archive.ics.uci.edu/dataset/120/e+coli+genes) | [10.24432/C5ZC71](https://doi.org/10.24432/C5ZC71) | UCI dataset |
| [119](https://archive.ics.uci.edu/api/dataset?id=119) | [Corel Image Features](https://archive.ics.uci.edu/dataset/119/corel+image+features) | [10.24432/C5K599](https://doi.org/10.24432/C5K599) | UCI dataset |
| [118](https://archive.ics.uci.edu/api/dataset?id=118) | [Coil 1999 Competition Data](https://archive.ics.uci.edu/dataset/118/coil+1999+competition+data) | [10.24432/C59W45](https://doi.org/10.24432/C59W45) | UCI dataset |
| [116](https://archive.ics.uci.edu/api/dataset?id=116) | [US Census Data (1990)](https://archive.ics.uci.edu/dataset/116/us+census+data+1990) | [10.24432/C5VP42](https://doi.org/10.24432/C5VP42) | UCI dataset |
| [105](https://archive.ics.uci.edu/api/dataset?id=105) | [Congressional Voting Records](https://archive.ics.uci.edu/dataset/105/congressional+voting+records) | [10.24432/C5C01P](https://doi.org/10.24432/C5C01P) | UCI dataset |
| [70](https://archive.ics.uci.edu/api/dataset?id=70) | [MONK's Problems](https://archive.ics.uci.edu/dataset/70/monk+s+problems) | [10.24432/C5R30R](https://doi.org/10.24432/C5R30R) | UCI dataset |
| [21](https://archive.ics.uci.edu/api/dataset?id=21) | [Chess (King-Rook vs. King-Knight)](https://archive.ics.uci.edu/dataset/21/chess+king+rook+vs+king+knight) | [10.24432/C56W2G](https://doi.org/10.24432/C56W2G) | UCI dataset |
| [90](https://archive.ics.uci.edu/api/dataset?id=90) | [Soybean (Large)](https://archive.ics.uci.edu/dataset/90/soybean+large) | [10.24432/C5JG6Z](https://doi.org/10.24432/C5JG6Z) | UCI dataset |
| [74](https://archive.ics.uci.edu/api/dataset?id=74) | [Musk (Version 1)](https://archive.ics.uci.edu/dataset/74/musk+version+1) | [10.24432/C5ZK5B](https://doi.org/10.24432/C5ZK5B) | UCI dataset |
| [113](https://archive.ics.uci.edu/api/dataset?id=113) | [Twenty Newsgroups](https://archive.ics.uci.edu/dataset/113/twenty+newsgroups) | [10.24432/C5C323](https://doi.org/10.24432/C5C323) | UCI dataset |
| [228](https://archive.ics.uci.edu/api/dataset?id=228) | [SMS Spam Collection](https://archive.ics.uci.edu/dataset/228/sms+spam+collection) | [10.24432/C5CC84](https://doi.org/10.24432/C5CC84) | UCI dataset |
| [350](https://archive.ics.uci.edu/api/dataset?id=350) | [Default of Credit Card Clients](https://archive.ics.uci.edu/dataset/350/default+of+credit+card+clients) | [10.24432/C55S3H](https://doi.org/10.24432/C55S3H) | UCI dataset |
| [419](https://archive.ics.uci.edu/api/dataset?id=419) | [Autistic Spectrum Disorder Screening Data for Children](https://archive.ics.uci.edu/dataset/419/autistic+spectrum+disorder+screening+data+for+children) | [10.24432/C5659W](https://doi.org/10.24432/C5659W) | UCI dataset |
| [479](https://archive.ics.uci.edu/api/dataset?id=479) | [Somerville Happiness Survey](https://archive.ics.uci.edu/dataset/479/somerville+happiness+survey) | [10.24432/C5PW36](https://doi.org/10.24432/C5PW36) | UCI dataset |
| [453](https://archive.ics.uci.edu/api/dataset?id=453) | [Dishonest Internet users Dataset](https://archive.ics.uci.edu/dataset/453/dishonest+internet+users+dataset) | [10.24432/C5FP4B](https://doi.org/10.24432/C5FP4B) | UCI dataset |
| [539](https://archive.ics.uci.edu/api/dataset?id=539) | [Divorce Predictors data set](https://archive.ics.uci.edu/dataset/539/divorce+predictors+data+set) | [10.24432/C53W5P](https://doi.org/10.24432/C53W5P) | UCI dataset |
| [141](https://archive.ics.uci.edu/api/dataset?id=141) | [UNIX User Data](https://archive.ics.uci.edu/dataset/141/unix+user+data) | [10.24432/C5302K](https://doi.org/10.24432/C5302K) | UCI dataset |
