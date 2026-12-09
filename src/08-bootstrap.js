  function stop() {                              // Tear down this instance: clear timers, hotkeys, and panels (for hot-reload)
    timers.forEach(clearInterval); keyHandlers.forEach((h) => removeEventListener('keydown', h, true));
    if (state.onResize) { removeEventListener('resize', state.onResize); state.onResize = null; }
    if (state.leagueObs) { try { state.leagueObs.disconnect(); } catch {} state.leagueObs = null; }
    if (state.restartTimer) clearTimeout(state.restartTimer);
    document.getElementById('pb-bot')?.remove();
    document.getElementById('pb-league')?.remove();
  }
  window.__pbBot = { frame, levelUp, itemChoice, blessing, cfg, state, stop }; // Exposed for launcher conditional breakpoints
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', panel); else panel(); // Build panel once DOM is ready
})();

