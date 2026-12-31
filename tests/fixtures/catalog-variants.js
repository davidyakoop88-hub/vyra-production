'use strict';
// The variant values the twenty catalog buttons had in scope, and the catalog key each one maps to.
// Checked in on purpose: the permanent suite must run in a shallow checkout with no other branch
// refs, so it cannot reach into git history for them. tests/widget-defaults-migration.test.js is the
// separate, skippable proof that these are the values the old inline literals actually used.
//
// The values here are the real ones from the tables that now live in widget-factory.js — a fixture
// with invented colours would prove nothing.
const CONTRACT = [
  // De tre familjer vars literaler ALDRIG lag i media.js — de byggdes i last-x-alerts.js,
  // custom-widgets.js och gift-fireworks.js. De har darfor ingen `marker`: baseline-beviset i
  // widget-defaults-migration.test.js galler media.js och hoppar over dem. Att fabriken ger exakt
  // det knapparna byggde bevisas i stallet falt for falt i tests/factory-last-eleven.test.js.
  { name: 'Last-X · design card', key: 'catalog:lastx:card' },
  { name: 'Eget innehåll · text', key: 'catalog:custom:text' },
  { name: 'Gift Fireworks · magnetic', key: 'catalog:giftfireworks:magnetic' },
  // Fan Level 50 ar en ny familj (aldrig en media.js-literal) — markerlos, som raderna ovan.
  { name: 'Fan Level 50 · Fly Love · Royal', key: 'catalog:fanlevel50:royal' },
  { name: 'Gift Bubbles', key: 'catalog:giftbubbles' },
  { name: 'Heart Fireworks', key: 'catalog:heartfireworks' },
  { name: 'Boxgame-klocka', key: 'catalog:boxgame' },
  { name: 'Bertil paket', key: 'catalog:vyrapaket:bertil' },
  { name: 'Chattavatar', key: 'catalog:vyrapaket:chattavatar' },
  { name: 'Chattavatar 2 · helkropp', key: 'catalog:vyrapaket:chattavatar:2' },
  { name: 'Chattavatar 3 · flanell', key: 'catalog:vyrapaket:chattavatar:3' },
  { name: 'Chattavatar 4 · svart klänning', key: 'catalog:vyrapaket:chattavatar:4' },
  { name: 'Chattavatar 5 · hörlurar', key: 'catalog:vyrapaket:chattavatar:5' },
  // Viewer Showcase (viewer-showcase.js): en nyckel per komposition, samma fabriksbyggare.
  { name: 'Viewer Showcase · Name Takeover', key: 'catalog:vyrapaket:showcase:takeover' },
  { name: 'Viewer Showcase · Halo Reveal', key: 'catalog:vyrapaket:showcase:halo' },
  { name: 'Viewer Showcase · Spotlight Slide', key: 'catalog:vyrapaket:showcase:spotlight' },
  // Energimätaren (energimatare.js): en nyckel per modell.
  { name: 'Energimätare · Vital', key: 'catalog:vyrapaket:energi:vital' },
  { name: 'Energimätare · Arcade', key: 'catalog:vyrapaket:energi:arcade' },
  { name: 'Energimätare · Minimal', key: 'catalog:vyrapaket:energi:minimal' },
  // Gåvotimer (gavotimer.js): en nyckel per utseende.
  { name: 'Gåvotimer · Klassisk röd', key: 'catalog:vyrapaket:timer:led' },
  { name: 'Gåvotimer · Bläddersiffror', key: 'catalog:vyrapaket:timer:flip' },
  { name: 'Gåvotimer · Bara siffror', key: 'catalog:vyrapaket:timer:ren' },
  // Matchpoäng (battle-poang.js): din och motståndarens poäng under en battle.
  { name: 'Matchpoäng', key: 'catalog:vyrapaket:matchpoang' },
  // Lagtavla (lagtavla.js): matchens ställning som en tv-tavla.
  { name: 'Lagtavla', key: 'catalog:vyrapaket:lagtavla' },
  // LED-kameraram (ledram.js): en ram, fyra modeller i panelen.
  { name: 'LED-kameraram', key: 'catalog:vyrapaket:ledram' },
  // Namnskylt (namnskylt.js): en skylt när någon kommer in.
  { name: 'Namnskylt', key: 'catalog:vyrapaket:namnskylt' },
  { name: 'Ordjakten', key: 'catalog:vyrapaket:ordjakten' },
  { name: 'Kulrace', key: 'catalog:vyrapaket:kulrace' },
  { name: 'Dragkamp', key: 'catalog:vyrapaket:dragkamp' },
  { name: 'Fiska', key: 'catalog:vyrapaket:fiska' },
  { name: 'Ringkungen', key: 'catalog:vyrapaket:ringkung' },
  { name: 'Quiz · Frågerad', key: 'catalog:vyrapaket:quiz:fragerad' },
  { name: 'Quiz · Spelkort', key: 'catalog:vyrapaket:quiz:spelkort' },
  { name: 'Quiz · Quiz Show', key: 'catalog:vyrapaket:quiz:quizshow' },
  // Hjärtan & moln (hjartmoln.js): en nyckel per gallerivariant, samma fabriksbyggare.
  { name: 'Hjärtan & moln · Profilhjärtan', key: 'catalog:heartcloud:profilhjartan' },
  { name: 'Hjärtan & moln · Glödande hjärtmoln', key: 'catalog:heartcloud:glodande' },
  { name: 'Social-alert · Glanskort', key: 'catalog:socialalert:glans' },
  { name: 'Social-alert · Ikon som öppnas', key: 'catalog:socialalert:kapsel' },
  { name: 'Top Gifter Podium', key: 'catalog:pgpodium' },
  { name: 'Top Streak Flip', key: 'catalog:pgstreak' },
  { name: 'Goal Pro', key: 'catalog:pggoal' },
  { name: 'Media · video', key: 'catalog:video', marker: "type:'video'",
    values: { title: 'Aurora', value: 'aurora.mp4', src: 'assets/videos/aurora.mp4' },
    bindings: { f: 'aurora.mp4', mediaTitle: () => 'Aurora', normalizeMediaFile: () => 'aurora.mp4', mediaAssetPath: () => 'assets/videos/aurora.mp4' } },

  { name: 'Top Gift · standard', key: 'catalog:topgift',
    marker: "type:'templateTopGift',x:70,y:180,width:280", bindings: { id: 'x' } },

  { name: 'Top Streak · standard', key: 'catalog:topstreak',
    marker: "type:'templateTopStreak',x:65,y:220,width:310", bindings: { id: 'x' } },
  { name: 'Top Streak · tema med egen bredd', key: 'catalog:topstreak:neon',
    marker: "type:'templateTopStreak',streakTheme:theme",
    bindings: { id: 'x', theme: 'neon', color: '#cf45ff', widths: { neon: 235, 'sakura-rail': 235, 'cyber-grid': 330, storm: 310 } } },
  { name: 'Top Streak · tema utan egen bredd', key: 'catalog:topstreak:inferno',
    marker: "type:'templateTopStreak',streakTheme:theme",
    bindings: { id: 'x', theme: 'inferno', color: '#ff671f', widths: { neon: 235, 'sakura-rail': 235, 'cyber-grid': 330, storm: 310 } } },
  { name: 'Top Streak · ram', key: 'catalog:topstreak:frame:amethyst-heart',
    marker: "type:'templateTopStreak',streakFrame:fid",
    bindings: { id: 'x', fid: 'amethyst-heart', f: { accent: '#c07bff' } } },

  { name: 'Top Like · tema', key: 'catalog:toplike:clean',
    marker: "type:'templateTopLike'", bindings: { id: 'x', theme: 'clean' } },
  { name: 'Ranking · Top Coins', key: 'catalog:ranking:templateTopCoins:gold',
    marker: "likeCount:5,likeTheme:theme,accent:type==='templateTopCoins'",
    bindings: { id: 'x', type: 'templateTopCoins', theme: 'gold', kind: { title: 'TOP COINS', icon: '●', label: 'Top Coins' } } },
  { name: 'Ranking · Top Points', key: 'catalog:ranking:templateTopPoints:violet',
    marker: "likeCount:5,likeTheme:theme,accent:type==='templateTopCoins'",
    bindings: { id: 'x', type: 'templateTopPoints', theme: 'violet', kind: { title: 'TOP POINTS', icon: '◆', label: 'Top Points' } } },

  { name: 'Heart Me Goal · tema', key: 'catalog:heartgoal:neon',
    marker: "type:'templateHeartGoal'", bindings: { id: 'x', t: 'neon', c: ['#ff3bc8', '#ffffff'] } },
  { name: 'Social Goal · likes/portrait', key: 'catalog:socialgoal:likes:2:portrait',
    marker: "type:'templateSocialGoal'", bindings: { id: 'x', kind: 'likes', model: 2, orient: 'portrait' } },
  { name: 'Social Goal · follows/landscape', key: 'catalog:socialgoal:follows:1:landscape',
    marker: "type:'templateSocialGoal'", bindings: { id: 'x', kind: 'follows', model: 1, orient: 'landscape' } },

  { name: 'Fan Level Up · tema', key: 'catalog:fanlevel:gold',
    marker: "type:'templateFanLevel'", bindings: { id: 'x', t: 'gold', c: ['#ff8a20', '#ffd36b'] } },
  { name: 'Gifter Level Up · layout', key: 'catalog:gifterlevel:profile',
    marker: "type:'templateGifterLevel'", bindings: { id: 'x', layout: 'profile' } },
  { name: 'New Follower Alert', key: 'catalog:followeralert',
    marker: "type:'templateFollowerAlert'", bindings: { id: 'x' } },

  { name: 'Glove Snipe · tap', key: 'catalog:glovesnipe:koiPearl:tap:2',
    marker: "type:'templateGloveSnipe'",
    bindings: {
      widgetId: 'x', id: 'koiPearl', kind: 'tap', multiplier: 2,
      d: ['Koi Pearl Lagoon', '🐟', 'KOI STRIKE'],
      labels: { boost: 'BATTLE BOOST', glove: 'GLOVE POWER', tap: 'TAP TAP', snipe: 'SNIPE ATTACK' },
      icons: { boost: '🐟', glove: '🥊', tap: '👆', snipe: '🎯' },
      p: ['Tjej', '#3ecdd6', '#e8c37a', 'ice', 'koi']
    } },
  { name: 'Glove Snipe · triple boost', key: 'catalog:glovesnipe:koiPearl:boost:3',
    marker: "type:'templateGloveSnipe'",
    bindings: {
      widgetId: 'x', id: 'koiPearl', kind: 'boost', multiplier: 3,
      d: ['Koi Pearl Lagoon', '🐟', 'KOI STRIKE'],
      labels: { boost: 'TRIPLE BOOST', glove: 'GLOVE POWER', tap: 'TAP TAP', snipe: 'SNIPE ATTACK' },
      icons: { boost: '🐟', glove: '🥊', tap: '👆', snipe: '🎯' },
      p: ['Tjej', '#3ecdd6', '#e8c37a', 'ice', 'koi']
    } },
  { name: 'Battle MVP · stil', key: 'catalog:battlemvp:ice',
    marker: "type:'templateBattleMvp',x:100,y:90,width:240",
    bindings: { id: 'x', b: { dataset: { mvpStyle: 'ice' } }, mvpColors: { ice: '#52d9ff' } } },
  // inferno and royal are the two styles the catalog offered that mvpColors never had an entry for,
  // so the old literal fell through to its `||'#ff8b16'` fallback. The real five-entry legacy table is
  // passed in on purpose: the miss has to be genuine, not staged by handing the literal an empty
  // object. This is what pins #ff8b16 as captured behaviour rather than a colour anyone chose.
  { name: 'Battle MVP · stil inferno (legacyfallback)', key: 'catalog:battlemvp:inferno',
    marker: "type:'templateBattleMvp',x:100,y:90,width:240",
    bindings: { id: 'x', b: { dataset: { mvpStyle: 'inferno' } },
      mvpColors: { ice: '#52d9ff', cyber: '#cb46ff', storm: '#6d7bff', aurora: '#4fd8c4', samurai: '#ff3355' } } },
  { name: 'Battle MVP · stil royal (legacyfallback)', key: 'catalog:battlemvp:royal',
    marker: "type:'templateBattleMvp',x:100,y:90,width:240",
    bindings: { id: 'x', b: { dataset: { mvpStyle: 'royal' } },
      mvpColors: { ice: '#52d9ff', cyber: '#cb46ff', storm: '#6d7bff', aurora: '#4fd8c4', samurai: '#ff3355' } } },
  { name: 'Battle MVP · ram', key: 'catalog:battlemvp:frame:gold-crown',
    marker: "type:'templateBattleMvp',mvpFrame:fid",
    bindings: { id: 'x', fid: 'gold-crown', f: { accent: '#ffc13b' } } },

  { name: 'Like Fountain', key: 'catalog:likefountain',
    marker: "type:'templateLikeFountain'", bindings: { id: 'x' } },
  // Skattkistan föddes i fabriken (skattkista.js, 2026-09-27) — det finns ingen äldre literal att
  // jämföra mot, så raden har ingen marker. Snapshoten är kontraktet.
  { name: 'Skattkista · kista', key: 'catalog:skattkista:kista' },
  { name: 'Skattkista · rad', key: 'catalog:skattkista:pill' },
  // Spellayout (2026-10-15): en ny familj, aldrig en media.js-literal — markerlös som raderna ovan.
  { name: 'Spellayout · Fortnite · bakgrund', key: 'catalog:spellayout:fortnite:bakgrund' },
  { name: 'Spellayout · Fortnite · kameraram', key: 'catalog:spellayout:fortnite:kameraram' },
  { name: 'Spellayout · Fortnite · spelram', key: 'catalog:spellayout:fortnite:spelram' },
  { name: 'Spellayout · Fortnite · topplista', key: 'catalog:spellayout:fortnite:lista' },
  { name: 'Spellayout · Fortnite · Top Gifter', key: 'catalog:spellayout:fortnite:gifter' },
  { name: 'Spellayout · Fortnite · följarmål', key: 'catalog:spellayout:fortnite:mal' },
  { name: 'Spellayout · Fortnite · Gift Campaign 4', key: 'catalog:spellayout:fortnite:kampanj4' },
  { name: 'Spellayout · Fortnite · Gift Campaign 6', key: 'catalog:spellayout:fortnite:kampanj6' },
  { name: 'Låtönskningar · YouTube', key: 'catalog:latonskningar:youtube' },
  { name: 'Låtönskningar · Spotify', key: 'catalog:latonskningar:spotify' },
  { name: 'Gift Campaign · tema/orientering', key: 'catalog:giftcampaign:neon:portrait',
    marker: "type:'templateGiftCampaign'", bindings: { id: 'x', t: 'neon', o: 'portrait', label: 'Neon Event' } },
  { name: 'Gift Jar · Royal Lion', key: 'catalog:giftjar:lion',
    marker: "type:'templateGiftJar'", bindings: { id: 'x', model: 'lion' } },
  // Guardian Emblem ar en NY familj, inte en migrerad — den har aldrig funnits som en literal i
  // media.js. Alla fyra praktstegen star med, for det ar matten och praktnivan som skiljer dem at
  // och ett kontrakt pa bara ett steg hade latit de andra tre glida.
  { name: 'Guardian Emblem · steg 1', key: 'catalog:guardianemblem:1' },
  { name: 'Guardian Emblem · steg 2', key: 'catalog:guardianemblem:2' },
  { name: 'Guardian Emblem · steg 3', key: 'catalog:guardianemblem:3' },
  { name: 'Guardian Emblem · steg 4', key: 'catalog:guardianemblem:4' },
  // Temat Grekisk neon (vyra-tema-neon.js, 2026-12-24): sex delar, en per widgetsort.
  { name: 'Grekisk neon · topplista', key: 'catalog:tema:grekisk:topplista' },
  { name: 'Grekisk neon · toppgava', key: 'catalog:tema:grekisk:toppgava' },
  { name: 'Grekisk neon · streak', key: 'catalog:tema:grekisk:streak' },
  { name: 'Grekisk neon · mvp', key: 'catalog:tema:grekisk:mvp' },
  { name: 'Grekisk neon · fyrverkeri', key: 'catalog:tema:grekisk:fyrverkeri' },
  { name: 'Grekisk neon · fontan', key: 'catalog:tema:grekisk:fontan' },
  { name: 'Kungligt blå · topplista', key: 'catalog:tema:kung:topplista' },
  { name: 'Kungligt blå · toppgava', key: 'catalog:tema:kung:toppgava' },
  { name: 'Kungligt blå · streak', key: 'catalog:tema:kung:streak' },
  { name: 'Kungligt blå · mvp', key: 'catalog:tema:kung:mvp' },
  { name: 'Kungligt blå · fyrverkeri', key: 'catalog:tema:kung:fyrverkeri' },
  { name: 'Kungligt blå · fontan', key: 'catalog:tema:kung:fontan' },
];

module.exports = { CONTRACT };
