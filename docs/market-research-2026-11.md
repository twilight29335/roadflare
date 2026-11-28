# Roadflare: competitive research and recommendations

*Researched 28 November 2026. The research covers the build in this repo (the in-game title is **Roadflare**; README and GDD still say Kestrel Run).*

**How to read this.** Plain statements with a source are facts from that source. Lines marked **[Inference]** are my judgement. Review scores and player counts are snapshots that change over time. Prices marked † are launch list prices from memory, not checked during this research.

## The game, as researched

| | |
|---|---|
| Genre | Single-player 3D arcade racer, third-person chase cam |
| Platform | Desktop browser now (Three.js + Vite); Unity port planned for **PC desktop** |
| Team | Solo, student finals project (STI IT2012) |
| Content | 3 tracks (2 circuits, 1 sprint), 8 cars, 5 named AI rivals with personalities, single race / Time Attack vs ghost / 3-round Cup, Rookie/Pro/Ace |
| Systems | Drift-charged boost, nitro from drift/draft/near-pass, wall slide, `R` reset, catch-up AI. No saves by design: the game is about playing, not long-term progression |
| Look | HDRI skies, PBR road/terrain, realistic glossy car models (Poly Pizza, CC-BY) mixed with low-poly Quaternius/Kenney props |
| Stage | Working prototype |
| Monetization | None. Release goal undecided |
| Your stated weak spots | All of them, mainly graphics |

---

## 1. Comparable games

| Game | Released | Platform | Price | Reviews | Sales / players | Why it succeeded or struggled |
|---|---|---|---|---|---|---|
| **Forza Horizon 6** | May 19, 2026 | Xbox, PC (PS5 later) | $69.99† | OpenCritic 91; Steam 82% of ~46k English reviews | Not published | Benchmark for open-world festival racing. Critics say it is a safe sequel carried by its setting (Japan) |
| **Tokyo Xtreme Racer** | EA Jan 23, 2025; 1.0 Sep 25, 2025 | PC | $49.99 at 1.0 | Steam ~93–96% (Overwhelmingly Positive, ~11.8k reviews) | ~16k peak CCU in Early Access | A clear signature mechanic (SP rival battles) plus strong nostalgia and named rivals. Called the best-rated Steam racer of 2025 |
| **Screamer** (Milestone) | Mar 26, 2026 | PC, PS5, Xbox | not checked | Steam Very Positive (~1.1k); OpenCritic 77 | not found | Polished presentation and deep combat-racing systems, but PC Gamer disliked the driving itself |
| **JDM: Japanese Drift Master** | May 21, 2025 | PC | not checked | Steam ~76% (Mostly Positive); OpenCritic 69 | not found | Drift physics and soundtrack praised. AI behaviour, performance and polish criticised |
| **Wreckreation** | Oct 28, 2025 | PC, PS5, Xbox | not checked | Steam ~65% (Mixed); Metacritic 68–69 | All-time peak 81–192 CCU; single digits now | Big sandbox/editor ambition from a small team; mixed execution, and the audience didn't stay |
| **Test Drive Unlimited Solar Crown** | Sep 2024 | PC, PS5, Xbox | $69.99† | Steam Mostly Negative; PS Store 2.16/5 | 5,305 Steam peak; publisher claims 500k+ players | **Flop lesson:** always-online servers failed at launch, which led to review-bombing and steep decline |
| **Need for Speed Unbound** | Dec 2022 | PC, PS5, Xbox | $69.99† | Steam Mixed (~20.5k English) | not checked | Art style widely praised; handling and drift feel criticised as weak; "formulaic" |
| **Hot Wheels Unleashed** | Sep 2021 | PC, consoles | $49.99† | not checked | 2M+ sold, 8M registered players (Apr 2023) | Strong licence plus a **track builder**: 350k+ player tracks |
| **art of rally** | Sep 2020 | PC, consoles | $24.99† | Steam Overwhelmingly Positive (count not checked) | No number; the studio says it beat expectations and paid for new hires | Tiny team, one distinctive **visual identity** (stylised top-down), handling that is easy to learn and hard to master |
| **Inertial Drift** | Aug 2020 | PC, consoles | €19.99 | Steam Very Positive (~85%, ~1.3k) | All-time peak 240 CCU | One fresh mechanic (twin-stick drift) earns loyalty, but the niche stays small |
| **Hotshot Racing** | Sep 2020 | PC, consoles | $19.99† | Steam ~76% (Mostly Positive, ~2.4k) | Estimated 40k–157k Steam copies (third-party models; they disagree) | Strong flat-shaded look. **Rubber-band AI** complaints; multiplayer-dependent design aged badly (peak 139 CCU) |
| **Parking Garage Rally Circuit** | 2024 (Switch Jun 2026) | PC, Switch | not checked | Steam ~97% (Overwhelmingly Positive, ~1.2–1.6k) | All-time peak 117 CCU | Solo-scale: one setting, deep drift handling, coherent Sega-era look. Loved by few |
| **Horizon Chase 2** | Apple Arcade 2022; PC (Epic) 2023 | Mobile, PC, consoles | not checked | 71% of critics recommend | not found | Readable retro arcade style; critics call it charming but light on challenge |
| **Slow Roads** (web) | Oct 2022 | Browser (Three.js) | Free (donations) | n/a | Viral; no number published | Proof that a Three.js driving game can spread on "no install" alone. A web.dev case study |

Sales numbers for most indie racers are not public. Where only third-party estimates exist, I say so.

---

## 2. Patterns across the genre

### What the winners share
1. **Handling is the product.** Every well-reviewed racer above is praised first for how it drives: art of rally, Inertial Drift, PGRC, TXR, JDM's drift model. Games with great presentation still get marked down when the driving disappoints. PC Gamer on Screamer: the reviewer "doesn't like the driving". Critics on NFS Unbound: drifting "not very impactful".
2. **One signature hook.** TXR has SP battles and rivals. Inertial Drift has twin-stick drift. Hot Wheels has toys and a track builder. art of rally has its camera and style. Jalopnik wrote a whole piece on how a small camera-angle change "completely transforms" art of rally.
3. **Visual identity beats fidelity for small teams.** Every indie success in the table (art of rally, PGRC, Hotshot, Horizon Chase) uses one coherent, stylised look. None of them tries to match AAA realism. Even NFS Unbound's most-praised feature was its art style, not its realism.
4. **Short, replayable events with clear goals.** Medal times, ghosts and rival battles. Content multiplies through variation, not new maps (PGRC builds its whole game in one garage).

### Common mistakes
1. **Depending on servers or a multiplayer population.** TDU Solar Crown's launch was sunk by server failures. Hotshot Racing and Wreckreation now have a handful of concurrent players, so any online mode is empty.
2. **Visible rubber-banding.** Recurring player complaints in Hotshot Racing, Forza Horizon 5 and F1 forums. Players accept difficulty; they object when catch-up makes clean driving pointless. One Hotshot reviewer: the AI finishes "within about a second behind you" no matter how well you drive.
3. **Weak AI and poor performance at launch.** These are JDM's top complaints despite good physics.
4. **Scope beyond the team.** Wreckreation's open sandbox-plus-editor pitch drew mixed execution reviews. **[Inference]** For a solo developer, this is the most relevant warning in the set.

### Commercial reality (challenges the "maybe Steam" option)
- PC Gamer notes that few new racing games reach the top ten of Steam revenue, and calls Forza Horizon "the last truly mainstream multiplatform racing series".
- Indie racers that reviewers love still peak at 100–250 concurrent players: PGRC 117, Inertial Drift 240, Hotshot 139.
- Chris Zukowski's informal bar for a real Steam success is about 250 reviews in the first month and $150k in 6–9 months. Wishlist-to-sale conversion has roughly halved in recent years.
- Web portals are large: Poki reports about 1 billion gameplays a month, CrazyGames about 30 million monthly players. Poki's SDK page states a 50/50 revenue split for traffic Poki brings.

---

## 3. Gaps and opportunities

| Unmet need | Evidence | How Roadflare could fill it |
|---|---|---|
| **Fair rivals instead of rubber-banding** | Hotshot, FH5 and F1 forum complaints | You already have 5 named rivals with personalities. Make their behaviour *readable and fair* instead of hidden catch-up |
| **Rivals as characters in a light arcade racer** | TXR's named-rival structure is central to its praise. **[Inference]** Few casual arcade racers do this | Rival intro cards, in-session head-to-head records ("Elena 2–1 You"), a rival who targets you in the Cup. Cheap and carries straight over to Unity |
| **Quality 3D racing in the browser with no install** | Slow Roads' "I didn't know this was possible in the browser"; portals list racing among their top categories | Your build already runs in Chrome. The portal space is crowded with low-quality racers. **[Inference]** A polished 3-track racer stands out there more than on Steam |
| **Short, pick-up-and-play sessions** | Portals are built around short sessions | Already Roadflare's design: no saves, straight into racing. Medal challenges on existing tracks add goals within a session |
| **Player-made content** | Hot Wheels: 350k+ player-made tracks | Long term only. Your spline-based road system (`ROAD_DATA_SPEC.md`) is the right foundation for a simple editor |

---

## 4. Roadflare vs the field

**Likely strengths**
- A complete, focused loop: unlock path, Cup, Time Attack with ghost, three difficulty levels. That is more structure than many solo prototypes have.
- Mechanics that reward skill: drift-charge boost, and nitro earned from drafting and near-passes. This is the same kind of skill-based resource loop praised in Inertial Drift and TXR. **[Inference]**
- Recovery-friendly design (wall slide, `R` reset) avoids the frustration critics punish.
- Rebindable keys, gamepad and touch, text size, reduced motion. That is already more accessibility than many indie racers ship with.
- No server dependency, so the TDU and Hotshot failure modes don't apply.

**Likely weaknesses**
- **Graphics: the problem is coherence, not fidelity.** Seen in a race at Greenvale: the near-photoreal glossy car sits in front of cartoon Kenney/Quaternius trees, flags and a ferris wheel, on flat grass. Every indie success above is *consistent* within its style. **[Inference]** Roadflare looks like an asset pack because the asset sources don't match each other, not because any single asset is low quality.
- **Real-car lookalikes.** The Apex V12 is visibly a Lamborghini Aventador. Other source models are named Ferrari F40, Mazda RX-7, Nissan GT-R, Dodge Challenger and Range Rover (`ASSET_CREDITS.md`). CC-BY covers the modeller's copyright, *not* the carmaker's trademark or design rights. Ferrari and Porsche are known to refuse game licences. Courts have sometimes sided with games (GTA IV "Turismo" in France; Saber v. Oovee), but a solo dev can't afford to be the test case. Fine for a class submission; a real risk for any public or paid release.
- **Content volume:** 3 tracks is thin next to every commercial comparable. **[Inference]** It's fine for a free web game if replay hooks exist.
- **Name inconsistency** (Roadflare in game, Kestrel Run in README/GDD) would hurt any store page or search.

**Unclear without playtesting**
- **Handling feel,** the most important factor in the whole genre. I didn't drive it enough to judge, so this needs outside players.
- How noticeable the catch-up AI is in practice.
- Audio quality (engine sound especially) and performance on low-end laptops.

---

## 5. Recommendations by area

Impact and effort are rated High/Med/Low. "Carries over" means the work survives the Unity port.

### Core loop and feel
| Change | Evidence | Impact | Effort |
|---|---|---|---|
| Run blind playtests with 5+ people who haven't played. Record them, then ask "describe the handling in 3 words" and "where did you crash or get confused" | Handling is the #1 praise or complaint in every review set above | High | Low |
| Tune drift entry and exit so the boost payoff is *felt*: a short FOV punch, an exhaust flash and a distinct sound on release | NFS Unbound marked down because drifting is "not very impactful" | High | Low–Med (carries over) |

### Mechanics, depth and replayability
| Change | Evidence | Impact | Effort |
|---|---|---|---|
| Reverse and mirrored versions of each track | PGRC builds deep replay from one location | Med | Low |
| Per-track medal challenges (no-wall run, drift score, nitro-only-on-straights) | PGRC and TXR use short goal-driven events | Med | Low–Med |

### Progression, pacing and difficulty
| Change | Evidence | Impact | Effort |
|---|---|---|---|
| Limit catch-up to *helping a trailing player only*: rivals ease off when far ahead but never speed up past their stats. Add a "Fair rivals" setting | Rubber-band complaints across Hotshot, FH5 and F1 | High | Low |

### Onboarding
| Change | Evidence | Impact | Effort |
|---|---|---|---|
| First-race contextual prompts ("Hold Space through this corner to charge a boost") instead of relying on the How-to-play screen | **[Inference]** Systems like drift-charge are invisible until someone shows you | Med | Low |

### UI/UX and controls
| Change | Evidence | Impact | Effort |
|---|---|---|---|
| Pick one name everywhere (UI, README, GDD, window title) | Discoverability basics | Med | Low |
| Show *why* rivals beat you on the results screen (best-lap gap, where you lost time) | TXR: rival framing; supports a fair-AI message | Med | Med |

### Art style and visual identity (your main concern)
You rejected a flat low-poly restyle on 27 Nov, and these recommendations respect that. The evidence points to **coherence** as the fix: raise the props toward the cars rather than lowering the cars.

| Change | Evidence | Impact | Effort |
|---|---|---|---|
| Replace the most cartoonish props *in the race camera's view* (ferris wheel, flags, stylised trees near the road) with PBR or realistic-proportion assets, or push them into the distance and fog | Every indie success has a coherent look; Roadflare's race view mixes two styles | High | Med |
| Terrain pass: textured or detail-mapped grass with colour variation instead of flat green near the road | The flat ground is the largest area of screen at speed | High | Med |
| In Unity: URP with one shared post stack (tonemapping, color grading LUT, mild bloom). Grade all three tracks from the same palette per time of day | Coherent grading is how small teams unify mixed assets **[Inference]** | High | Med (Unity work, so it carries over) |
| Show before/after screenshots for each change and keep only the ones you like | Your feedback memory: judge visuals by look and feel | n/a | Low |

### Audio
| Change | Evidence | Impact | Effort |
|---|---|---|---|
| Spend most of the audio effort on the engine: layered loops crossfaded by RPM, plus turbo/backfire on lift-off. Music second | JDM's soundtrack is a top praise point; engine audio carries "feel" **[Inference]** | Med | Med |

### Story, theme and world
| Change | Evidence | Impact | Effort |
|---|---|---|---|
| Turn the 5 rivals into the game's hook: pre-race intro card, head-to-head records, one-line post-race taunts, a Cup "nemesis" | TXR's rival structure is central to its praise | High | Low–Med (carries over) |

### Content volume and variety
| Change | Evidence | Impact | Effort |
|---|---|---|---|
| Add new *events* on existing tracks before new tracks (reverse, night or golden-hour variants, elimination) | PGRC; cheaper than new environments | Med | Low–Med |
| A 4th track only after the above, and only if playtests ask for it | Wreckreation's scope warning | Low | High |

### Technical performance and polish
| Change | Evidence | Impact | Effort |
|---|---|---|---|
| Test on a weak integrated-GPU laptop and fix anything under 30 FPS before adding content | JDM's top complaints were performance and stability | High | Med |

### Accessibility
| Change | Evidence | Impact | Effort |
|---|---|---|---|
| Add a steering assist / auto-brake assist toggle and colour-blind-safe HUD markers (shape plus colour) | FH5's accessibility set (game-speed slider, colour-blind filters, subtitles, TTS) | Med | Low–Med |

### Monetization and pricing (release goal undecided)
| Change | Evidence | Impact | Effort |
|---|---|---|---|
| **Recommended:** release the browser build free after finals, on itch.io first, then CrazyGames/Poki. No paid Steam release for now | Indie racer peaks of 100–250 CCU on Steam; portal scale; the game is already web-native | High | Low–Med |
| If you ever charge money, replace every real-car lookalike first | Trademark/design-rights risk (Ferrari/Porsche licensing stance; GTA "Turismo" case) | High | Med |

### Store page, trailer and marketing
| Change | Evidence | Impact | Effort |
|---|---|---|---|
| A 20–30 s capture that opens on a drift-boost overtake of a named rival. No logo intro | **[Inference]** Hooks sell; Jalopnik's camera piece shows a single visual idea can carry coverage | Med | Low |

### Community and post-launch
| Change | Evidence | Impact | Effort |
|---|---|---|---|
| Don't build online multiplayer | TDU servers; Hotshot and Wreckreation player counts | High (risk avoided) | — |
| Weekly time-attack seed with a shareable result string (like Wordle-style sharing) | **[Inference]** Fits short sessions; needs no server | Med | Low |

### Retention and engagement
Roadflare has no saves by design, so retention comes from the racing itself: rivals worth beating within a session, medal challenges and weekly seeds.

---

## 6. Do these first

1. **Blind handling playtest with 5 people.** It's the factor that most decides reviews in this genre, and it costs an afternoon.
2. **Visual coherence pass in the race view**: near-road props, ground textures, one colour grade, with before/after screenshots for your approval. This is your top concern, and the evidence says coherence is the fix.
3. **Fair rivals:** catch-up only helps trailing players, plus a "Fair rivals" toggle.
4. **Drift-boost payoff:** a short FOV punch, exhaust flash and distinct sound when the charged boost fires, so the core mechanic feels rewarding.
5. **Rival identity:** intro cards and in-session head-to-head records. Cheap, it carries over to Unity, and it's the clearest differentiator available.

### Longer-term roadmap
| Phase | Work |
|---|---|
| Before the Unity port | Items 1–5; decide one name; list real-car lookalikes to replace (you re-import assets in Unity anyway, so swap them then) |
| Unity port (finals) | URP plus one post stack; engine-audio layering; accessibility assists; low-end performance check |
| After finals | Release the free web build (itch.io, then a portal); reverse/mirror tracks; weekly seeds; medal challenges |
| Only if web numbers justify it | 4th track; a simple spline track editor; reconsider Steam with original car designs |

---

## 7. Sources

**Games**
- Forza Horizon 6: [OpenCritic](https://opencritic.com/game/19996/forza-horizon-6), [PC Gamer review](https://www.pcgamer.com/games/racing/forza-horizon-6-review/), [Steam](https://store.steampowered.com/app/2483190/Forza_Horizon_6/), [Notebookcheck roundup](https://www.notebookcheck.net/Forza-Horizon-6-reviews-are-in-mostly-positive-with-some-caveats.1297253.0.html)
- Tokyo Xtreme Racer: [GamesRadar](https://www.gamesradar.com/games/racing/legendary-japanese-racing-game-dev-goes-under-the-radar-for-18-years-quietly-emerges-to-drop-the-best-rated-steam-racer-of-2025-and-gives-fans-20-days-to-grab-it-at-a-hefty-discount-before-the-price-jumps-to-usd50), [Gematsu](https://www.gematsu.com/2025/09/tokyo-xtreme-racer-launches-september-25), [PCGH](https://www.pcgameshardware.de/Spiele-Thema-239104/News/Tokyo-Xtreme-Racer-Finaler-Release-Wertungen-1482896/), [SteamDB](https://steamdb.info/app/2634950/charts)
- Screamer: [PC Gamer review](https://pcgamer.com/games/racing/screamer-review), [OpenCritic](https://opencritic.com/game/20167/screamer/reviews?page=2)
- JDM: Japanese Drift Master: [PC Gamer review](https://www.pcgamer.com/games/racing/jdm-japanese-drift-master-review), [Steam](https://store.steampowered.com/app/1153410/JDM_Japanese_Drift_Master/), [Vaporlens](https://vaporlens.app/app/1153410/jdm_japanese_drift_master/stats/details)
- Wreckreation: [Steam](https://store.steampowered.com/app/1594040/Wreckreation/), [review roundup](https://www.inkl.com/news/wreckreation-review-roundup-creative-sandbox-racer-lands-with-mixed-critic-scores), [Raijin](https://raijin.gg/app/1594040/Wreckreation), [Tracker.gg](https://tracker.gg/population/steam/1594040)
- Test Drive Unlimited Solar Crown: [Push Square](https://www.pushsquare.com/news/2025/07/everyone-focuses-on-steam-concurrents-but-ps5-is-by-far-our-biggest-community-test-drive-unlimited-dev-hits-back), [Dot Esports](https://dotesports.com/general/news/test-drive-unlimited-solar-crown-is-being-review-bombed-following-early-access-server-issues), [Notebookcheck](https://www.notebookcheck.net/Test-Drive-Unlimited-dev-downplays-low-Steam-player-counts-claiming-stronger-support-as-a-PS5-game.1064959.0.html), [Steambase](https://steambase.io/apps/1249970)
- Need for Speed Unbound: [PC Gamer review](https://www.pcgamer.com/need-for-speed-unbound-review), [OpenCritic](https://opencritic.com/game/13962/need-for-speed-unbound/reviews), [ClutchPoints roundup](https://clutchpoints.com/gaming/need-for-speed-unbound-review-scores)
- Hot Wheels Unleashed: [Gematsu, 2M sales](https://www.gematsu.com/2023/04/hot-wheels-unleashed-sales-top-two-million), [MP1st](https://mp1st.com/news/hot-wheels-unleashed-sales-exceed-2-million-units-with-8-million-registered-players-worldwide)
- art of rally: [Overtake (Funselektor)](https://overtake.gg/news/comments/81867), [Jalopnik on the camera](https://jalopnik.com/how-a-small-change-in-camera-angle-completely-transform-1849152549), [GamingBolt interview](https://gamingbolt.com/?p=498368), [Wikipedia](https://en.wikipedia.org/wiki/Art_of_Rally)
- Inertial Drift: [Steam](https://store.steampowered.com/app/1184480/Inertial_Drift), [SteamDB](https://steamdb.info/app/1184480/charts)
- Hotshot Racing: [Steambase](https://steambase.io/apps/609920), [Raijin](https://raijin.gg/app/609920/Hotshot_Racing), [Vaporlens](https://vaporlens.app/app/609920/hotshot_racing/stats/details), [Steam rubber-band thread](https://steamcommunity.com/app/609920/discussions/0/2952628643853821162)
- Parking Garage Rally Circuit: [Steam](https://store.steampowered.com/app/2737300/Parking_Garage_Rally_Circuit), [SteamDB](https://steamdb.info/app/2737300/charts), [Gematsu](https://www.gematsu.com/games/parking-garage-rally-circuit)
- Horizon Chase 2: [Gematsu](https://www.gematsu.com/2023/09/horizon-chase-2-now-available-for-switch-pc), [Destructoid](https://www.destructoid.com/long-awaited-arcade-racer-horizon-chase-2-launches-as-an-epic-exclusive/), [Gaming Bible review](https://www.gamingbible.com/reviews/horizon-chase-2-review-270337-20240701)
- Slow Roads: [web.dev case study](https://web.dev/case-studies/slow-roads), [PC Gamer](https://www.pcgamer.com/explore-endless-roads-in-this-beautiful-driving-game-that-runs-in-your-browser), [Prima Games](https://primagames.com/gaming/slow-roads-chill-driving-game-browser)

**Market and design**
- [PC Gamer: Forza Horizon is the last truly mainstream racing series](https://www.pcgamer.com/gaming-industry/steam-week-in-review-forza-horizon-is-the-last-truly-mainstream-multiplatform-racing-series/)
- [Wishlist inflation (Inven Global on Zukowski's data)](https://www.invenglobal.com/articles/27273/steam-wishlist-inflation-value-of-1-wishlist-cut-in-half-but-predictive-power-remains-unchanged), [GamesRadar on "hidden gems"](https://www.gamesradar.com/games/between-the-total-failures-and-the-stardew-valley-sized-hits-expert-says-its-the-hidden-gems-quietly-making-hundreds-of-thousands-of-dollars-for-small-devs-that-show-steam-is-doing-okay)
- [Poki SDK (revenue split)](https://sdk.poki.com/), [Poki State of Web Gaming 2026](https://poki.com/blog/state-of-web-gaming-report-2026), [Playgama portal comparison](https://playgama.com/blog/business-faqs/poki-vs-crazygames-vs-gamedistribution-revenue-share/), [CrazyGames docs](https://docs.crazygames.com)
- [Rubber-banding: cheatcc analysis](https://www.cheatcc.com/articles/why-mario-kart-s-rubber-band-ai-feels-rigged-not-just-hard/), [FH5 Steam thread](https://steamcommunity.com/app/1551360/discussions/0/597399610072265590), [F1 24 forum](https://forums.ea.com/discussions/f1-24-general-discussion-en/rubber-banding-is-the-biggest-issue/8365888)
- [Xbox: FH5 accessibility features](https://news.xbox.com/en-us/2021/11/04/gaming-for-everyone-the-accessibility-features-of-forza-horizon-5/)
- Car IP: [IBA on 3D objects in games](https://www.ibanet.org/ip-july-2021-3d-object-video-games-ip), [Saber v. Oovee (Eric Goldman)](https://blog.ericgoldman.org/archives/2022/10/first-amendment-protects-videogames-depiction-of-tractors-trade-dress-saber-v-oovee.htm), [Osgoode IP on vehicle trademark suits](https://www.yorku.ca/osgoode/iposgoode/?p=40269). These are not legal advice; check with a lawyer before any paid release.
