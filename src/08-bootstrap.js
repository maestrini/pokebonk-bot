  function stop() {                              // Tear down this instance: clear timers, hotkeys, and panels (for hot-reload or launcher close)
    try { state.setScanMute?.(false); } catch {}
    timers.forEach(clearInterval); timers.length = 0;
    keyHandlers.forEach((h) => removeEventListener('keydown', h, true)); keyHandlers.length = 0;
    if (state.onResize) {
      removeEventListener('resize', state.onResize);
      if (typeof visualViewport !== 'undefined' && visualViewport?.removeEventListener) visualViewport.removeEventListener('resize', state.onResize);
      state.onResize = null;
    }
    if (state.onHudPointerDown) { removeEventListener('pointerdown', state.onHudPointerDown, true); state.onHudPointerDown = null; }
    if (state.onHudClick) { removeEventListener('click', state.onHudClick, true); state.onHudClick = null; }
    if (state.onCamPointerDown) { removeEventListener('pointerdown', state.onCamPointerDown, false); state.onCamPointerDown = null; }
    if (state.onCamWheel) { removeEventListener('wheel', state.onCamWheel, false); state.onCamWheel = null; }
    if (state.leagueObs) { try { state.leagueObs.disconnect(); } catch {} state.leagueObs = null; }
    if (state.restartTimer) { clearTimeout(state.restartTimer); state.restartTimer = null; }
    document.getElementById('pb-bot')?.remove();
    document.getElementById('pb-league')?.remove();
    document.getElementById('pb-analytics')?.remove();
    document.getElementById('pb-notifs')?.remove();
    document.getElementById('pb-compass')?.remove();
    document.getElementById('pb-compass-style')?.remove();
    document.getElementById('pb-notifs-style')?.remove();
    document.getElementById('pb-theme-style')?.remove();
    document.getElementById('pb-hud-click-style')?.remove();
    if (window.__pbBot?.stop === stop) window.__pbBot = null;
  }
  // Auto-close bot & planner UI if launcher.mjs / start.bat console is closed (heartbeat timeout > 7.5s)
  every(() => {
    if (typeof window.__pbLauncherBeat === 'number' && Date.now() - window.__pbLauncherBeat > 7500) stop();
  }, 1500);
  window.__pbBot = {
    frame, levelUp, itemChoice, blessing,
    sanctuaryPath, seals, cashOvertime, leaveSanctuary, shinySwap,
    shopData, dittoData, forgetData, zoneRouteData, pactData,
    cfg, state, stop,
  }; // Exposed for launcher conditional breakpoints
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', panel); else panel(); // Build panel once DOM is ready
})();

