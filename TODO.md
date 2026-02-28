# Void Drifter — Project TODO

## Completed

### Initial Release
- [x] Vite + TypeScript project, canvas game loop with fixed timestep (60fps)
- [x] Vector math library, input handling (WASD + arrows), camera with smooth follow + screen shake
- [x] Player ship with momentum/drift physics, thrust particles, invincibility frames on hit
- [x] Orbital weapon system — 5 types: Blaster, Laser, Orb (piercing), Shotgun (spread), Railgun (piercing high-dmg)
- [x] Weapons auto-fire at nearest enemy, orbit the player ship
- [x] 5 enemy types with distinct AI:
  - Drone (simple chase, hexagon)
  - Charger (winds up then lunges, chevron shape)
  - Tank (slow, armored, rotating plates)
  - Swarm (fast, tiny, pulsing)
  - Sniper (keeps distance, orbits, diamond shape)
- [x] Wave spawner with difficulty scaling over time (more enemies, harder types, stat scaling)
- [x] XP orb drop + magnet pickup system
- [x] Level-up upgrade picker (3 choices: new weapons or stat boosts)
- [x] 12 upgrade options: 5 weapon adds, Hull Plating, Thrusters, Magnet, Overcharge, Overclock, Repair Kit, Gyroscope
- [x] Particle system: thrust exhaust, hit sparks, death bursts, gravity
- [x] Parallax starfield background
- [x] HUD: HP bar, XP bar, level, timer, kill count, weapon count
- [x] Full game flow: title screen → gameplay → upgrade pauses → death screen → restart
- [x] Commit: `8df2ccb`

### Polish Pass 1
- [x] Dash/dodge ability (spacebar) with cooldown, iframes, afterimage trail
- [x] Enemy projectiles — snipers now fire homing bolts at the player
- [x] Damage numbers — floating text on enemy hits showing damage dealt
- [x] Screen flash on level-up (golden flash + screen shake)
- [x] Mini-map — circular radar in top-right showing enemy positions
- [x] Smarter weapon targeting — weapons spread fire across multiple nearby enemies (round-robin)
- [x] Dash cooldown indicator on HUD
- [x] Updated title screen controls (shows spacebar for dash)

### Polish Pass 2
- [x] Sound effects via Web Audio API synthesis (kill, player hit, dash, level up, explosion, boss spawn)
- [x] Boss enemy every 2 minutes — "Void Guardian" with ring-fire attack, boss HP bar, 3-second warning
- [x] Bomber enemy — rushes player, explodes on death dealing area damage
- [x] Splitter enemy — splits into 3 swarm children on death
- [x] Health pickups — 15% chance to drop from enemies, green orbs with cross icon, heal 8 HP
- [x] Low HP vignette — red radial gradient overlay when HP < 35%
- [x] Boss spawn screen shake + sound
- [x] Bosses not culled at distance (always chase)
- [x] Bomber and splitter added to wave configs (bomber from minute 2.5, splitter from minute 4)

### Win State (Roguelike Structure)
- [x] 5-stage progression system with stage-specific enemy pools
- [x] Stage bosses (Void Sentinel, Warden, Herald, Tyrant, Overlord)
- [x] Boss HP multipliers scaling per stage (1x to 3.5x)
- [x] Stage clear screen with 25% HP heal between stages
- [x] Final boss (Void Overlord) fires 24 projectiles (double ring)
- [x] Victory screen with run stats on final boss defeat
- [x] Stage indicator on HUD (Stage X/5)
- [x] Stage-specific boss names on boss HP bar
- [x] Victory sound effect
- [x] Regular spawning stops during boss fights

### Juice Pass — Combo, Crits, Bombs, Slow-Mo
- [x] Kill combo system — consecutive kills within 2.5s build a combo counter
- [x] Combo XP multiplier (up to 4x at combo 15+), escalating color labels (COMBO → ON FIRE → FRENZY → RAMPAGE → UNSTOPPABLE)
- [x] XP vacuum at combo 15+ — all XP orbs magnetize to player
- [x] Critical hits — 10% base chance, 3x damage, yellow "CRIT" text + particles + sound
- [x] Screen-clearing bomb (Q key) — kills all regular enemies, 300 damage to bosses, clears enemy projectiles
- [x] Bomb charges: start with 1, gain 1 per stage clear, max 3, upgradeable
- [x] Slow-motion on boss kill — 1s of 25% speed for dramatic effect
- [x] New upgrades: Precision Core (+5% crit chance), Ordnance Bay (+1 bomb charge)
- [x] Combo milestone sound effects with escalating pitch
- [x] Max combo tracked and shown on death/victory screens

## TODO — Future Polish

### Gameplay
- [ ] Weapon evolution system (combine 2 weapons at max level)
- [ ] Score leaderboard (localStorage)

### Content
- [ ] More weapons (flamethrower, mines, tesla coil, shield)
- [ ] More upgrades (armor, lifesteal, explosion on kill)
- [ ] Passive abilities
- [ ] Multiple ship types to choose from

### Visual
- [ ] Weapon-specific projectile shapes (arrows, bolts, etc.)
- [ ] Nebula / space dust background layers

### Audio
- [ ] Background music (Web Audio API synthesis)
- [ ] Engine hum

### Technical
- [ ] Touch controls for mobile
- [ ] Gamepad support
- [ ] Performance: spatial hash for collision detection
- [ ] High score persistence
