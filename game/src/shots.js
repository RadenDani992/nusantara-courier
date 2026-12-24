// Staged screenshot states (?shot=cover|boat|market|map). Each one is a
// real moment of the game — same code, same HUD — framed so the map,
// character, route, landmark and task all read in one glance.
export function applyShot(state, name) {
  if (!name) return false;
  state.mode = 'play';
  state.mapOpen = false;
  state.banner.t = 0;
  state.coins = 145;
  state.shellsFound = 7;
  state.discovered = new Set(['pos', 'mercusuar']);
  state.stamina = 0.86;

  if (name === 'cover') {
    // On foot through Kampung Senja, parcel on her back, the golden
    // route arcing over the sea to the lighthouse on the horizon.
    state.taskIndex = 1;
    state.carrying = true;
    state.player.x = 1580; state.player.y = 2790;
    state.player.dirX = 1; state.player.dirY = 0.2;
    state.player.moving = true;
    state.player.walkPhase = 2.2;
    state.boat.x = 1830; state.boat.y = 2960; state.boat.angle = -0.25;
    state.boat.occupied = false;
    state.phaseOverride = 0.16;
    state.camera.x = 2100; state.camera.y = 2800; state.camera.zoom = 0.58;
    state.camera.targetZoom = 0.58;
  } else if (name === 'boat') {
    // Sailing the strait toward Mercusuar Karang, wake trailing,
    // wind astern, route line leading to the beacon.
    state.taskIndex = 1;
    state.carrying = true;
    state.boat.x = 2180; state.boat.y = 3020;
    state.boat.angle = -0.24; state.boat.speed = 360;
    state.boat.occupied = true;
    state.player.x = state.boat.x; state.player.y = state.boat.y;
    state.phaseOverride = 0.34;
    state.camera.x = 2520; state.camera.y = 2910; state.camera.zoom = 0.62;
    state.camera.targetZoom = 0.62;
    for (let i = 0; i < 26; i++) {
      state.particles.wake(
        state.boat.x - Math.cos(state.boat.angle) * (60 + i * 13),
        state.boat.y - Math.sin(state.boat.angle) * (60 + i * 13) + (i % 5 - 2) * 7,
        state.boat.angle,
      );
    }
  } else if (name === 'market') {
    // Dusk at the floating market: lanterns lit, awnings up,
    // delivering the message bottle to the juragan.
    state.taskIndex = 3;
    state.carrying = true;
    state.coins = 210;
    state.shellsFound = 11;
    state.discovered = new Set(['pos', 'mercusuar', 'pasar']);
    state.player.x = 4190; state.player.y = 2890;
    state.player.dirX = 1; state.player.dirY = -0.3;
    state.player.moving = true;
    state.player.walkPhase = 4.1;
    state.boat.x = 3920; state.boat.y = 3040; state.boat.angle = 0.5;
    state.boat.occupied = false;
    state.phaseOverride = 0.74;
    state.camera.x = 4280; state.camera.y = 2820; state.camera.zoom = 0.58;
    state.camera.targetZoom = 0.58;
  } else if (name === 'map') {
    // The big parchment map: whole archipelago, every landmark
    // labelled, golden route from the market to the wayang gate.
    state.taskIndex = 5;
    state.carrying = true;
    state.coins = 265;
    state.shellsFound = 14;
    state.discovered = new Set(['pos', 'mercusuar', 'pasar', 'rempah']);
    state.player.x = 4280; state.player.y = 2820;
    state.boat.x = 3920; state.boat.y = 3040; state.boat.angle = 0.5;
    state.boat.occupied = false;
    state.phaseOverride = 0.55;
    state.camera.x = 4280; state.camera.y = 2820; state.camera.zoom = 0.7;
    state.camera.targetZoom = 0.7;
    state.mapOpen = true;
  } else {
    return false;
  }
  state.shotMode = true;
  return true;
}
