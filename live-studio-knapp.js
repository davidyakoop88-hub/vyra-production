// KNAPPEN "TILL LIVE STUDIO" I LAYOUT (David 2026-12-28, godkänd bild). media.js kopierar länken och ropar hit;
// här öppnas LIVE Studio och rutan med de tre stegen. TikToks egna filer rörs aldrig: källan klistrar kunden in själv.
// På hemsidan, i en äldre app och utan LIVE Studio på datorn går programmet inte att öppna, och då säger steg 1 det.
(() => {
  if (window.VyraLiveStudio) return;
  const LOKAL = ['127.0.0.1', 'localhost'].includes(location.hostname);
  let ruta = null, knapp = null;
  function stang(tillbaka) {
    if (!ruta) return;
    ruta.remove(); ruta = null;
    if (tillbaka && knapp?.isConnected) knapp.focus();
  }
  async function oppna() {
    if (!LOKAL) return false;
    try { const r = await fetch('/api/lokal/live-studio', { method: 'POST' }); return r.ok && (await r.json()).ok === true; } catch { return false; }
  }
  const steg = (n, rubrik, text) => `<li${n === 1 ? ' class="klar"' : ''}><i aria-hidden="true">${n === 1 ? '✓' : n}</i><div><b>${rubrik}</b><small>${text}</small></div></li>`;
  function placera() {
    if (!ruta || !knapp?.isConnected) return;
    const r = knapp.getBoundingClientRect(), b = ruta.offsetWidth, h = ruta.offsetHeight;
    ruta.style.left = Math.max(12, Math.min(r.right - b, innerWidth - b - 12)) + 'px';
    ruta.style.top = Math.max(12, Math.min(r.bottom + 12, innerHeight - h - 12)) + 'px';
  }
  async function visa(fran) {
    stang(); knapp = fran;
    const d = ruta = document.createElement('section');
    d.id = 'liveStudioRuta'; d.tabIndex = -1;
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-labelledby', 'liveStudioRubrik');
    d.innerHTML = '<h3 id="liveStudioRubrik">Lägg in VYRA i LIVE Studio</h3><ol>'
      + steg(1, 'Länken är kopierad', LOKAL ? 'LIVE Studio öppnas nu' : 'Öppna LIVE Studio på datorn')
      + steg(2, 'Lägg till källa → Länk', 'Klicka där inne i LIVE Studio')
      + steg(3, 'Klistra in och spara', 'Tryck Ctrl och V. Klart, du gör det bara en gång.') + '</ol>';
    document.body.append(d); placera(); new ResizeObserver(placera).observe(d); d.focus({ preventScroll: true });   // översättningen gör rutan högre
    if (LOKAL && !(await oppna())) d.querySelector('small').textContent = 'Öppna LIVE Studio på datorn';
  }
  // Ett tryck utanför stänger. Knappen själv räknas inte dit: då öppnas rutan om och länken kopieras igen.
  addEventListener('pointerdown', e => { if (ruta && !ruta.contains(e.target) && !e.target.closest?.('#tillLiveStudio')) stang(); }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape' && ruta) { e.stopPropagation(); stang(true); } }, true);
  addEventListener('resize', () => stang());
  window.VyraLiveStudio = Object.freeze({ visa, stang });
})();
