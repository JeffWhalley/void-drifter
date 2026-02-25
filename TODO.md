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

## TODO — Future Polish

### Gameplay
- [ ] Enemy projectiles (snipers should shoot)
- [ ] Boss enemies every 2 minutes
- [ ] Weapon evolution system (combine 2 weapons at max level)
- [ ] Dash/dodge ability (spacebar)
- [ ] Health pickups from enemies
- [ ] Score leaderboard (localStorage)

### Content
- [ ] More enemy types (bomber, spawner, splitter)
- [ ] More weapons (flamethrower, mines, tesla coil, shield)
- [ ] More upgrades (armor, lifesteal, explosion on kill)
- [ ] Passive abilities
- [ ] Multiple ship types to choose from

### Visual
- [ ] Damage numbers floating text
- [ ] Screen flash on level-up
- [ ] Weapon-specific projectile shapes (arrows, bolts, etc.)
- [ ] Enemy death screen flash
- [ ] Nebula / space dust background layers
- [ ] Mini-map

### Audio
- [ ] Background music (Web Audio API synthesis)
- [ ] Shoot / hit / death / level-up sound effects
- [ ] Engine hum

### Technical
- [ ] Touch controls for mobile
- [ ] Gamepad support
- [ ] Performance: spatial hash for collision detection
- [ ] High score persistence
