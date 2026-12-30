# AquaTrace

**Live site:** https://aquatrace-pk.vercel.app

Pakistan pumps out more groundwater than the rain and rivers put back, but few farmers can see the trend. AquaTrace shows two things on one map: how much water NASA's satellites say each district of Punjab and Khyber Pakhtunkhwa has gained or lost since 2002, and the water levels farmers measure in their own wells.

> A student research project. Not a medical or official water-safety service. Get drinking water tested by PCRWR or another laboratory.

![Home page: how full each district is against its 2004–2009 average](docs/home.png)

## Play it

**[Ten years, one well](https://aquatrace-pk.vercel.app/play)** puts you on a farm in one of 43 real districts, from 2010 to 2019. You choose the crops and the pumping hours, and decide whether to pay for drip lines, laser levelling, a recharge pit or a deeper bore. Three neighbours pump the same water, and you can agree a limit with them. The end screen draws your ten years beside what the satellites saw.

![The game: a farm above the ground cut open, during the monsoon](docs/play.jpg)

- **Real:** each district's yearly rain and stored water, from the files in `data/`. Farming as usual ends where the satellites say the district ended.
- **From a source:** crop water needs and watering losses (FAO), laser levelling savings (a survey of 80 farms). All are linked on the page.
- **Simplified for play:** coins, prices, depths, neighbours, and 1 cm of stored water moving the drawing 1 ft.

The rules are in `web/src/lib/game.ts` and checked by `npm test`. Scores stay on the player's device. The home page also plays all the satellite months as a film, with each district drawn as a hole in the ground.

## Blocks of water

![Punjab and KP as blocks of water, September 2026](docs/blocks.jpg)

[aquatrace-pk.vercel.app/blocks](https://aquatrace-pk.vercel.app/blocks) shows every district as a block of water in 3D. The blocks sink and rise with the satellite months, the thin line marks the 2004–2009 average, and you can listen: one drop every three months, lower when the water is lower. The change is stretched about 400,000 times, and the bottom of a block has no meaning, because the satellites see only changes.

## What the data shows for three districts

| District | Change per year since 2002 | Since 2015 | Last 12 months against 2004–2009 |
|---|---|---|---|
| Okara | −2.3 cm (−2.6 to −2.0) | −2.4 cm (−3.5 to −1.3) | −35.8 cm |
| Pakpattan | −2.1 cm (−2.5 to −1.8) | −2.0 cm (−3.4 to −0.7) | −32.9 cm |
| Sahiwal | −1.6 cm (−1.8 to −1.3) | −1.7 cm (−2.8 to −0.6) | −23.0 cm |

All three are clearly falling. These figures count all water (groundwater, soil, rivers), and the satellites blur areas about 300 km wide, so the three districts share most of the same signal. They are not three independent findings. There are no farmer readings yet; the wells under "Examples" on the map are made up and labelled.

## How it works

```mermaid
flowchart LR
  N[NASA GRACE and GRACE-FO] --> J[Monthly GitHub Action]
  J --> F[(CSV and JSON in this repo)]
  P[NASA POWER rain] --> F
  G[geoBoundaries districts] --> F
  F --> W[Next.js site on Vercel]
  U[Farmers' phones] -->|works offline, sends later| W
  W <-->|row-level security| D[(Neon Postgres)]
```

- `pipeline/` averages the satellite grid over districts and fits trends with 95% ranges.
- `db/` holds the schema. Each request runs as a limited role, so the database itself decides who sees what.
- `web/` is the site, in English and Urdu.

## Run it

```bash
pip install -r pipeline/requirements.txt
python pipeline/download.py    # about 270 MB
python pipeline/satellite.py
pytest tests

cd web && npm install
vercel env pull .env.local     # or fill in .env.example
python ../db/migrate.py
npm run dev
npm test                       # the rules of the game
```

`pytest db` checks the access rules against the real database and undoes everything it does.

To make someone an admin who can check lab reports, add their id: `insert into admins select id from neon_auth."user" where email = '…';`

## Sources

| Data | Source | Terms |
|---|---|---|
| Water storage | [NASA GSFC mascons RL06 v2.0](https://earth.gsfc.nasa.gov/geo/data/grace-mascons) | Open NASA data |
| Rain | [NASA POWER](https://power.larc.nasa.gov/) | Open NASA data |
| Districts, 2019 | [geoBoundaries](https://doi.org/10.1371/journal.pone.0231866), Runfola et al. 2020 | Public domain |

## Limits

- Satellite values are not groundwater alone, and not the depth of any well.
- NASA POWER rain jumps in 2020 in every district at once, so years before and after it should not be compared. The game stops at 2019 for this reason.
- Districts created after 2019 are missing.
- Anyone can enter readings. Big jumps are marked, but a believable wrong number is not caught.
- The Urdu has not been checked by a translator.
