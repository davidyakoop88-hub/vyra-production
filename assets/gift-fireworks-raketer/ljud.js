(() => {
  // LJUDET (live 2026-12-09): app.js skickar 'firework-sound' (launch/burst) per raket i den här sidan.
  // Studion/overlayn som bäddat in sidan spelar uppskjutning och smäll (gift-fireworks.js, fwSpelaLjud).
  // Laddas FÖRE app.js, så att ingen raket hinner gå utan ljud. Samma vidarebefordran som
  // assets/gift-fireworks-november/widget.js.
  addEventListener('firework-sound', ev => {
    try { if (parent !== window && parent.VyraFireworks && frameElement) parent.VyraFireworks.ljudSignal(frameElement, ev.detail); } catch (_) {}
  });
})();
