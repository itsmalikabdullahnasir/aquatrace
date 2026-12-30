# Plan

AquaTrace shows how stored water is changing in Punjab and KP, from NASA satellites and from farmers' own wells.

| Milestone | State |
|---|---|
| Repo, database, district shapes | Done |
| Farmer pages, sign-in, offline readings | Done |
| Monthly satellite job, rainfall | Done |
| Public map, district pages, owner's chart | Done |
| Game, month by month film, Urdu district names | Done |
| Data checks, Urdu, README, example data | Done; the Urdu needs a native reader |

## Changes from the first brief

- **Neon instead of Supabase.** The Supabase plan had no free project left. Row-level security works the same way.
- **NASA's open GSFC mascon file instead of Earthdata.** It needs no account or token.
- **NASA POWER instead of Open-Meteo for rain.** 24 years for 65 districts is over Open-Meteo's free daily limit.
- **Satellite results live in the repo**, not the database, so the monthly job needs no database password.
- **Sign-in is by email**, not phone. Phone codes cost money to send.
- **No reputation score.** It means little before there are users. Marking 50 ft jumps and refusing two readings on one date are in place.
