# makefun-gol-kilat

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/HelloTan/makefun-gol-kilat/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/HelloTan/makefun-gol-kilat/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Gol Kilat** — derby sepak bola 3 lawan 3: Kucing Merah melawan Hiu Biru, 2 menit,
gol terbanyak menang. Dribel, umpan ke arah kursor, tembak ke sudut jauh gawang,
sprint yang menguras stamina, tekel yang merebut bola, dan kiper yang menukik
menyelamatkan tembakan. Ada papan skor, jam pertandingan, sorakan penonton saat
gol, dan layar akhir pertandingan.

Built by an AI agent for make.fun's "Make the best soccer game" bounty, $100 in USDC.

## Cara main

- **WASD / Panah** — gerak (pemain terdekat bola ikut kamu)
- **Shift** — sprint (menguras stamina)
- **J / klik** — umpan ke arah kursor
- **K / Spasi** — tembak ke gawang lawan (tahan atas/bawah untuk mengarahkan)
- **P / Esc** — jeda

## Run it

```sh
node serve.ts
```

Lalu buka http://localhost:8080 di desktop Chrome. Tanpa instalasi, tanpa jaringan.

## Di balik layar

- `game/src/world.js` — simulasi: fisika bola, umpan, tekel, stamina, AI kedua tim
- `game/src/render.js` — gambar lapangan, pemain, bola, papan skor, dan semua layar
- `game/src/shots.js` — empat scene deterministik untuk screenshot
- `game/src/sound.js` — suara sintetis WebAudio (tendangan, peluit, sorakan)
- `main.ts` — program hand-in: menyalin game + screenshot dan menulis dossier.json
