// vyra-sprak-widget-en.js — widgetarnas egen text på engelska (sändningens språk, 2026-12-11).
//
// Läses av vyra-sprak-sandning.js och BARA av den. Studions ordlistor (vyra-sprak-*-en.js) används
// inte här med flit: widgetarna visar tittarnas namn och chattrader, och en kort chrome-post som
// "Tack" eller "Mål" får aldrig översätta det en tittare skrivit. Här står därför bara text som
// widgetarna själva ritar, och den matchas som HEL sträng.
//
// Uppmätt, inte gissad: varje katalogwidget (197 st) skapades i studion, fick en gåva, ett hjärta,
// en följare, en delning, en chattrad, en prenumeration och en medlem, och varje textnod, attribut
// och canvas-fillText samlades in. Det som är svenska står här. Tittarnamn, gåvonamn från TikTok
// (Rose, Lion, Galaxy) och siffror står inte här — de är redan sändningens text.
//
// Ny widget med ny svensk text: lägg till posten här. tests/browser/sandning-sprak.browser.test.js
// skapar varje widget på engelska och faller på svensk text som blivit kvar.
(function () {
  'use strict';
  const text = {
    // ---- Studions handtag på duken (ligger inne i .widget) ----
    'Rotera (Shift = 15°-steg)': 'Rotate (Shift = 15° steps)',
    'Ändra giftstorlek': 'Resize the gift', 'Ändra hela widgeten': 'Resize the whole widget',

    // ---- Topplistor och rubriker ----
    'FLEST HJÄRTAN': 'TOP LIKES', 'Flest hjärtan': 'Top Likes',
    'FLEST': 'TOP', 'HJÄRTAN': 'LIKES',
    'FLEST MYNT': 'TOP COINS', 'Flest mynt': 'Top Coins',
    'FLEST POÄNG': 'TOP POINTS', 'Flest poäng': 'Top Points',
    'TOPPCOMBO': 'TOP COMBO', 'Toppcombo': 'Top Combo',
    'TOPPGIVARE': 'TOP GIFTER', 'Toppgivare': 'Top Gifter',
    '👑 NY ETTA!': '👑 NEW #1!',
    'SENASTE GÅVOGIVARE': 'LATEST GIFTER',
    'Senaste händelsen': 'Latest event',
    'TROGEN SUPPORTER': 'LOYAL SUPPORTER',

    // ---- Mål ----
    'FÖLJARMÅL': 'FOLLOWER GOAL', 'Följarmål': 'Follower goal',
    'LIKEMÅL': 'LIKE GOAL', 'Hjärtmål': 'Like goal',
    'DIAMANTMÅL': 'DIAMOND GOAL', 'Diamantmål': 'Diamond goal',
    'GÅVOMÅL': 'GIFT GOAL', 'Gåvomål': 'Gift goal',
    'MÅL NÅTT!': 'GOAL REACHED!', 'mål nått': 'goal reached', 'Mål nått': 'Goal reached',
    'Väntar på första gåvan…': 'Waiting for the first gift…',
    'HEART ME-MÅL': 'HEART ME GOAL', '♥ HEART ME-MÅL': '♥ HEART ME GOAL', 'Heart Me-mål': 'Heart Me goal',
    'av': 'of',
    '1 · Rak stapel': '1 · Straight bar', '2 · Pill': '2 · Pill', '3 · Ring': '3 · Ring',
    '4 · Mätare': '4 · Gauge', '5 · Steg': '5 · Steps', '6 · Bara siffra': '6 · Number only',
    '7 · Stående': '7 · Vertical', '8 · Smal med pil': '8 · Slim with arrow',
    '9 · Stående kapsel': '9 · Vertical capsule', '9 · Senaste bidrag och takt': '9 · Latest gifts and pace',
    'Mål Pro': 'Goal Pro', 'Mål Pro · Rak stapel': 'Goal Pro · Straight bar', 'Mål Pro · Kapsel': 'Goal Pro · Capsule',
    'Mål Pro · Ring': 'Goal Pro · Ring', 'Mål Pro · Mätare': 'Goal Pro · Gauge', 'Mål Pro · Steg': 'Goal Pro · Steps',
    'Mål Pro · Bara siffra': 'Goal Pro · Number only', 'Mål Pro · Stående': 'Goal Pro · Vertical',
    'Mål Pro · Smal med pil': 'Goal Pro · Slim with arrow', 'Mål Pro · Stående kapsel': 'Goal Pro · Vertical capsule',
    'Matchpoäng': 'Battle score',
    'LED-kameraram': 'LED camera frame',
    'Lagtavla': 'Team scoreboard',
    // Namnskylt (namnskylt.js)
    'Namnskylt': 'Name plate',
    'TIM': 'HRS', 'MIN': 'MIN', 'SEK': 'SEC', 'Gåvotimer · Klassisk röd': 'Gift timer · Classic red',
    'Gåvotimer · Bläddersiffror': 'Gift timer · Flip clock', 'Gåvotimer · Bara siffror': 'Gift timer · Digits only',
    'LIVE-ENERGI': 'LIVE ENERGY', 'Full energi!': 'Full energy!',
    'Hjärtan, gåvor, delningar och följare fyller på': 'Likes, gifts, shares and follows fill it up',
    'Energimätare · Vital': 'Energy meter · Vital', 'Energimätare · Arcade': 'Energy meter · Arcade',
    'Energimätare · Minimal': 'Energy meter · Minimal',
    // Energimätarens nivåer (2026-12-11). Tittarnamn i "mest energi" står kvar som de är.
    'Energin är slut': 'The energy is gone', 'Inga händelser fyller på': 'Nothing fills it up',
    'Fyll på innan energin tar slut': 'Fill it up before the energy runs out',
    'Bossnivå – fyll den för att besegra bossen': 'Boss level – fill it to beat the boss',

    // ---- Alerts och nivåer ----
    'NY FÖLJARE': 'NEW FOLLOWER', 'Ny följare': 'New follower',
    'Ny följare · Guld': 'New follower · Gold', 'Ny följare · Hav': 'New follower · Ocean',
    'Ny följare · Rodnad': 'New follower · Blush',
    'TAR SCENEN': 'TAKES THE STAGE',
    'NY NIVÅ': 'LEVEL UP', 'NY NIVÅ UPPLÅST': 'NEW LEVEL UNLOCKED',
    'NY FANNIVÅ': 'FAN LEVEL UP', 'Ny fannivå': 'Fan level up', 'FANNIVÅ': 'FAN LEVEL',
    'Ny gåvonivå': 'Gifter level up', 'GÅVONIVÅ': 'GIFTER LEVEL',
    'FANKLUBB': 'FAN CLUB', '#FANKLUBB': '#FANCLUB', 'Fannivå 50': 'Fan level 50',
    'EN BESKYDDARE ANLÄNDER': 'A GUARDIAN ARRIVES', 'BESKYDDARE': 'GUARDIAN',
    'Tack för ditt beskydd': 'Thank you for your protection',
    'Guardian · Blå kristall': 'Guardian · Blue crystal', 'Guardian · Grön aura': 'Guardian · Green aura',
    'Tittarfokus · Strålkastare': 'Viewer spotlight · Spotlight',
    'Tittarfokus · Ljusgloria': 'Viewer spotlight · Halo', 'Tittarfokus · Stort namn': 'Viewer spotlight · Big name',
    'Kul att du är här!': 'Great to have you here!',
    'Tittare': 'Viewer', 'Tittare2': 'Viewer2', 'Tittare3': 'Viewer3',

    // ---- Gåvor, kampanjer, burkar ----
    'Gåvokampanj': 'Gift campaign', 'GÅVOKAMPANJ': 'GIFT CAMPAIGN',
    'LÅT KRISTALLTRÄDGÅRDEN VÄXA': 'GROW THE CRYSTAL GARDEN', 'HJÄLP OSS I MÅL': 'PUSH THE EVENT',
    'Gåvoburk': 'Gift jar', 'Gåvoburk · Kungligt lejon': 'Gift jar · Royal lion',
    'Gåvoburk · Glöddraken': 'Gift jar · Ember dragon', 'Gåvoburk · Stigande fenix': 'Gift jar · Rising phoenix',
    'Gåvoburk · Midnattspantern': 'Gift jar · Midnight panther', 'Gåvoburk · Safirpåfågeln': 'Gift jar · Sapphire peacock',
    'Gåvobubblor': 'Gift bubbles', '✦ Gåvobubblor': '✦ Gift bubbles',
    'Gåvofyrverkeri': 'Gift fireworks',
    'Gåvofyrverkeri · Supernova': 'Gift fireworks · Supernova', '✦ Gåvofyrverkeri · Supernova': '✦ Gift fireworks · Supernova',
    'Gåvofyrverkeri · November': 'Gift fireworks · November', '✦ Gåvofyrverkeri · November': '✦ Gift fireworks · November',
    'Gåvofyrverkeri · Gåvoraketer': 'Gift fireworks · Gift rockets', '✦ Gåvofyrverkeri · Gåvoraketer': '✦ Gift fireworks · Gift rockets',
    'Syns i sändningen vid en gåva': 'Shows in the stream when a gift arrives',
    'Hjärtfontän': 'Like fountain', 'Hjärtfontän · Glansigt glas': 'Like fountain · Glossy glass',
    'Hjärtfontän · Neonkontur': 'Like fountain · Neon outline', 'Hjärtfontän · Seriehjärta': 'Like fountain · Comic heart',
    'Hjärtfontän · Tvåtonat hjärta': 'Like fountain · Two-tone heart', 'Hjärtfontän · Kromhjärta': 'Like fountain · Chrome heart',
    'Givarpallen': 'Gifter podium',
    'Givarpallen · Förgyllt lejon': 'Gifter podium · Gilded lion', 'Givarpallen · Midnattsfjäril': 'Gifter podium · Midnight butterfly',
    'Givarpallen · Åskväktaren': 'Gifter podium · Thunder warden', 'Givarpallen · Stjärnkejsaren': 'Gifter podium · Stellar emperor',
    'Givarpallen · Sakura i månsken': 'Gifter podium · Moonlit sakura',
    'Matchens MVP': 'Battle MVP', 'Lejonstriden MVP': 'Lion Clash MVP',
    'HELA PAKETET': 'THE FULL PACK', 'MATCHBOOST': 'BATTLE BOOST',
    'PRINSESSATTACK': 'PRINCESS STRIKE', 'SAMURAJATTACK': 'SAMURAI STRIKE', 'GRAFFITIATTACK': 'GRAFFITI STRIKE',
    'FROSTATTACK': 'FROST STRIKE', 'KUNGLIG ATTACK': 'ROYAL STRIKE', 'RÄVATTACK': 'FOX STRIKE',
    'DJUNGELVRÅL': 'JUNGLE ROAR', 'GÅVOSMÄLL': 'GIFT BLAST', 'KRONATTACK': 'CROWN STRIKE', 'MASKERAD ATTACK': 'MASKED STRIKE',
    'MIAMI-ATTACK': 'MIAMI STRIKE', 'KOI-ATTACK': 'KOI STRIKE',
    'Rosa prinsessa': 'Pink Princess', 'Kunglig rubin': 'Royal Ruby', 'Molnräven': 'Cloud Fox',
    'Samurajstorm': 'Samurai Storm', 'Gatukonst': 'Street Art', 'Isfrost': 'Ice Frost',
    'Djungelanden': 'Jungle Spirit', 'Gyllene helg': 'Golden Holiday', 'Guldkronan': 'Golden Crown', 'Koilagunen': 'Koi Pearl Lagoon',
    'Maskeradbalen': 'Masquerade Ball', 'Molnräven · Videoeffekter': 'Cloud Fox · Video FX',
    'SKATTKISTA': 'TREASURE CHEST', 'från': 'from', 'öppnas': 'opens',
    'Förhandsvisning · syns i sändningen när en kista kommer': 'Preview · shows in the stream when a chest arrives',

    // ---- Välkomst, bild och video ----
    'VÄLKOMMEN': 'WELCOME',
    'Välkommen till liven! Följ och bli en del av teamet · Tack för alla gåvor!': 'Welcome to the live! Follow and join the team · Thanks for all the gifts!',
    'Välj en bild i panelen →': 'Choose an image in the panel →',
    'Välj en video i panelen →': 'Choose a video in the panel →',
    'Följ mig på': 'Follow me on', 'dittnamn': 'yourname', '@dittnamn': '@yourname', 'Sociala konton': 'Social accounts',

    // ---- Hjärtan & moln ----
    'Hjärtan & moln': 'Likes & clouds',

    // ---- Boxning och timers ----
    'Redo för nästa rond': 'Ready for the next round', 'KÄMPA FÖR VARJE SEKUND': 'FIGHT FOR EVERY SECOND',
    'Tid kvar': 'Time left',

    // ---- Bertil ----
    'BERTIL PAKET': 'BERTIL PACK', 'Äggregn': 'Egg rain', 'Glasskaos': 'Ice cream chaos',
    'Melonplask': 'Melon splash', 'Allt samtidigt': 'Everything at once',
    'AI-ANIMERAD UNDERHÅLLNING · VYRA': 'AI-ANIMATED ENTERTAINMENT · VYRA',

    // ---- Spel: ordjakt och quiz ----
    'ORDJAKTEN': 'WORD HUNT', 'Ordna bokstäverna': 'Unscramble the letters',
    'Skriv hela ordet i chatten': 'Type the whole word in chat',
    'Matchen är slut': 'The match is over', 'Ingen löste ett ord den här matchen': 'Nobody solved a word this match',
    'Ingen löste det · inga poäng': 'Nobody solved it · no points', 'Hoppade över ordet': 'Skipped the word',
    'Ordet var': 'The word was',
    'SVARA I CHATTEN': 'ANSWER IN CHAT',
    'Vilken planet kallas den röda planeten?': 'Which planet is called the red planet?',
    'En moderator skriver !quiz i chatten för att starta': 'A moderator types !quiz in chat to start',
    'Quiz · Frågerad': 'Quiz · Question row', 'Quiz · Frågesport': 'Quiz · Quiz show',

    // ---- Spel: kulrace, dragkamp, ringkungen, fiske (canvas) ----
    'KULRACE': 'MARBLE RACE', 'Kulrace': 'Marble race',
    'SICKSACKEN': 'THE ZIGZAG', 'PLINKOT': 'THE PLINKO', 'KVARNEN': 'THE MILL', 'SNURRGATAN': 'SPIN STREET',
    'HOPPET': 'THE JUMP', 'MÅL': 'FINISH', 'SNABB': 'FAST', 'SÄKER': 'SAFE',
    'Väntar på första !med': 'Waiting for the first !med', 'Skriv !med': 'Type !med', 'Skriv': 'Type',
    'i chatten': 'in chat', 'så startar nästa lopp, och du får en kula': 'to start the next race and get a marble',
    'Skriv !med i chatten för att vara med': 'Type !med in chat to join',
    'tre banor · topp 3 till semifinalen': 'three tracks · top 3 to the semifinal',
    'DRAGKAMP': 'TUG OF WAR', 'Dragkamp': 'Tug of war', 'Ingen runda pågår': 'No round in progress',
    'RÖDA': 'RED', 'BLÅ': 'BLUE', 'Röda': 'Red', 'Blå': 'Blue',
    'Skriv 1 eller 2 så börjar det': 'Type 1 or 2 to start', 'NYSS MED': 'JUST JOINED',
    'Skriv 1 för Röda': 'Type 1 for Red', 'Skriv 2 för Blå': 'Type 2 for Blue',
    'RINGKUNGEN': 'RING KING', 'Ringkungen': 'Ring King',
    'Ingen kung än — vinn och ta tronen': 'No king yet — win and take the throne',
    'SÅ SPELAR DU': 'HOW TO PLAY',
    '6. Bäst av tre ronder — först till två': '6. Best of three rounds — first to two',
    '1. Skriv !med tjej eller !med kille': '1. Type !med tjej or !med kille',
    '2. Tappa på skärmen = slå': '2. Tap the screen = punch',
    '3. Skriv i chatten = garde': '3. Chat = guard',
    '4. Publiken: skriv 1 eller 2 och tappa': '4. Audience: type 1 or 2 and tap',
    '5. Gåvor hjälper — men behövs aldrig': '5. Gifts help — but are never needed',
    'I KÖN': 'IN QUEUE', '!med tjej / !med kille': '!med tjej / !med kille',
    'Tom kö — skriv !med tjej eller !med kille': 'Empty queue — type !med tjej or !med kille',
    'En till i kön så börjar matchen': 'One more in the queue and the match starts',
    'FISKA': 'FISHING', 'Fiska': 'Fishing', 'Gös': 'Zander', 'guldbete': 'golden bait', 'Napp!': 'A bite!',
    'Ovanlig!': 'Rare!', 'Bett i sjön': 'Bites in the lake',
    'Skriv !fiska i chatten för': 'Type !fiska in chat', 'att kasta': 'to cast',
    'Skriv !fiska': 'Type !fiska', 'i chatten för att kasta': 'in chat to cast',
    'Kvällens topp': "Tonight's best", 'EXEMPEL · syns inte i sändningen': 'EXAMPLE · not shown in the stream',
    'nästa kast': 'the next cast', 'Ingen fångst än': 'No catch yet',
    // Fiska: kvällens rytm (tävlingar, storfisken, kvällens fisk och albumet, 2026-12-11). fiska.js översätter
    // texten före mätning och radbrytning, så här står hela meningar. Fångsternas namn står i fiska.js (NAMN_EN).
    'Skriv !fiska i chatten för att kasta': 'Type !fiska in chat to cast', 'Skriv !fiska för att kasta': 'Type !fiska to cast',
    'Sjön är stängd just nu': 'The lake is closed right now', 'Streamern öppnar sjön med !fiskestart': 'The streamer opens the lake with !fiskestart',
    'Sjön är öppen – skriv !fiska': 'The lake is open – type !fiska', 'Sjön är stängd': 'The lake is closed',
    'Sjön är full – vänta en stund': 'The lake is full – wait a moment', 'Något stort nappar!': 'Something big is biting!',
    'Likes fyller sjöns bettmätare': "Likes fill the lake's bite meter", 'En gåva ger guldbete till nästa kast': 'A gift gives gold bait for the next cast',
    'Gåvor behövs aldrig för att fiska': 'Gifts are never needed to fish',
    'Tävling pågår – flest poäng vinner': 'Contest on – most points wins', 'Nästa !fiska startar en tävling': 'The next !fiska starts a contest',
    'Storfisken: tappa tillsammans när den nappar': 'The big fish: tap together when it bites',
    'Storfisken nappar!': 'The big fish is biting!', 'Storfisken! Tappa på skärmen – alla drar': 'The big fish! Tap the screen – everyone pulls',
    'Storfisken': 'Big fish', 'Den nappar…': 'It is biting…',
    'STORFISKEN ÄR UPPE!': 'THE BIG FISH IS UP!', 'STORFISKEN SLET SIG': 'THE BIG FISH GOT AWAY', 'Så nära!': 'So close!',
    'till den som tappade': 'to the one who tapped', 'Ingen hann få upp något': 'Nobody landed anything in time',
    'SÄLLSYNT FÅNGST': 'RARE CATCH', 'LEGENDARISK FÅNGST': 'LEGENDARY CATCH',
    'Vanlig': 'Common', 'Sällsynt!': 'Rare!', 'Legendarisk!': 'Legendary!', 'dubbla poäng': 'double points', 'Bäst:': 'Best:',

    // ---- Låtönskningar ----
    'LÅTÖNSKNINGAR': 'SONG REQUESTS', 'NU SPELAS': 'NOW PLAYING', 'Önskad låt': 'Requested song',
    'Nästa låt': 'Next song', 'En till låt': 'Another song', '!play <låt>': '!play <song>',
    '!play <låt + artist>': '!play <song + artist>',
    'EXEMPEL · SPOTIFY INTE ANSLUTET': 'EXAMPLE · SPOTIFY NOT CONNECTED', 'Exempellåt': 'Example song',
    'KOMMANDE LÅTAR': 'UP NEXT', 'Nästa önskade låt': 'Next requested song', 'Låt från Spotifys kö': "Song from Spotify's queue",
    'Låtönskningar · YouTube': 'Song requests · YouTube', 'Låtönskningar · Spotify': 'Song requests · Spotify',
  };

  // Hjärteffekterna heter "<effekt> · när tittarna tappar (hjärtan)" på duken och
  // "Hjärtan & moln · <effekt>" som titel.
  const EFFEKTER = {
    'Profilhjärtan': 'Profile hearts', 'Fallande hjärtan': 'Falling hearts', 'Hjärtmoln': 'Heart cloud',
    'Glödande hjärtmoln': 'Glowing heart cloud', 'Kristallhjärtan': 'Crystal hearts', 'Stjärnstoft': 'Stardust',
    'Blixtmoln': 'Lightning cloud', 'Organiskt moln': 'Organic cloud', 'Levande moln': 'Living cloud',
  };
  for (const [sv, en] of Object.entries(EFFEKTER)) {
    text[sv + ' · när tittarna tappar (hjärtan)'] = en + ' · when viewers tap (likes)';
    text['Hjärtan & moln · ' + sv] = 'Likes & clouds · ' + en;
  }

  const SALL_EN = { vanlig: 'common', vanliga: 'common', ovanlig: 'uncommon', ovanliga: 'uncommon', 'sällsynt': 'rare', 'sällsynta': 'rare', legendarisk: 'legendary', legendariska: 'legendary' };
  const num = '(\\d[\\d\\u00a0\\u202f ]*)';
  const monster = [
    // Talen skrivs med svensk form (Intl sv-SE): "4,4 mn" och "3,1 kg" blir "4.4M" och "3.1 kg".
    [/^(\d+)(?:,(\d+))? (tn|mn|md)$/, (_, h, d, e) => h + (d ? '.' + d : '') + ({ tn: 'K', mn: 'M', md: 'B' })[e]],
    [/^(\d+),(\d+) kg$/, '$1.$2 kg'],
    [/^SKICKADE (.+)$/, 'SENT $1'],
    [/^skickade (.+)$/, 'sent $1'],
    [new RegExp('^av ' + num + ' · ' + num + ' kvar$'), 'of $1 · $2 left'],
    [new RegExp('^ca ' + num + ' min kvar$'), 'about $1 min left'],
    [new RegExp('^' + num + ' av ' + num + ' med$'), '$1 of $2 joined'],
    [/^I KÖN · (\d+)$/, 'IN QUEUE · $1'],
    [/^(\d+) dragare$/, (_, n) => n + (n === '1' ? ' puller' : ' pullers')],
    [/^(\d+)% KLART$/, '$1% DONE'],
    [/^FANNIVÅ (\d+)$/, 'FAN LEVEL $1'],
    // Energimätaren (2026-12-11).
    [/^NIVÅ (\d+)$/, 'LEVEL $1'],
    [/^Fyll på – annars faller nivå (\d+)$/, 'Fill it up – or level $1 falls'],
    [/^Full mätare tar er till nivå (\d+)$/, 'A full meter takes you to level $1'],
    [/^Mest energi på nivån: (.+)$/, 'Most energy this level: $1'],
    [/^Kvällens rekord: nivå (\d+)$/, "Tonight's record: level $1"],
    [/^Energin tog slut – tillbaka till nivå (\d+)$/, 'Out of energy – back to level $1'],
    [/^Nivå (\d+)!( · mest energi: (.+))?$/, (_, n, m, vem) => 'Level ' + n + '!' + (m ? ' · most energy: ' + vem : '')],
    [/^Bossen besegrad! Nivå (\d+)( · mest energi: (.+))?$/, (_, n, m, vem) => 'Boss beaten! Level ' + n + (m ? ' · most energy: ' + vem : '')],
    // Vad som fyller mätaren: "Hjärtan, gåvor och chatt fyller på" i alla kombinationer.
    [/^((?:Hjärtan|Gåvor|Delningar|Följare|Chatt)(?:(?:, | och )(?:hjärtan|gåvor|delningar|följare|chatt))*) fyller på$/, (_, l) => {
      const ord = { 'hjärtan': 'likes', 'gåvor': 'gifts', delningar: 'shares', 'följare': 'follows', chatt: 'chat' };
      const d = l.split(/, | och /).map(x => ord[x.toLowerCase()]);
      const t = d.length < 2 ? d[0] : d.slice(0, -1).join(', ') + ' and ' + d[d.length - 1];
      return t.charAt(0).toUpperCase() + t.slice(1) + ' fill it up';
    }],
    [/^Fannivå (\d+)$/, 'Fan level $1'],
    [/^GÅVONIVÅ (\d+)$/, 'GIFTER LEVEL $1'],
    [/^ROND • (\d+)$/, 'ROUND • $1'],
    [/^ROND (\d+)$/, 'ROUND $1'],
    [/^(.+) har guldbete till$/, '$1 has golden bait for'],
    [/^önskad av Tittare(\d*)$/, 'requested by Viewer$1'],
    [/^Önskad av tittare(\d*)( · \d+:\d\d)?$/, (_, n, t) => 'Requested by viewer' + n + (t || '')],
    [/^önskad av (.+)$/, 'requested by $1'],
    [/^Önskad av (.+)$/, 'Requested by $1'],
    [/^· delas av (\d+)$/, '· split between $1'],
    [/^Matchen börjar när (\d+) till står i kön$/, (_, n) => 'The match starts when ' + n + ' more ' + (n === '1' ? 'joins' : 'join') + ' the queue'],
    // Ordjakten. Orden och ledtrådarna är svenska spelinnehåll (spelinnehall.js: "inbyggda svenska ord") och står
    // kvar — svaret är ett svenskt ord, så en engelsk ledtråd hade pekat fel. Bara ramen runt dem översätts.
    [/^(.+) · (\d+) bokstäver$/, '$1 · $2 letters'],
    [/^(\d+) bokstäver$/, '$1 letters'],
    [/^ORD (\d+) \/ (\d+)$/, 'WORD $1 / $2'],
    [/^MATCH (\d+) · KLAR$/, 'MATCH $1 · DONE'],
    [/^(.+) vann matchen!$/, '$1 won the match!'],
    [/^Ny match om (\d+) s · alla börjar från noll$/, 'New match in $1 s · everyone starts from zero'],
    [/^Lösning: (.+) · inga poäng$/, 'Solution: $1 · no points'],
    [/^(.+) löste ordet! \+(\d+)(?: · (\d+) i rad)?$/, (_, namn, p, n) => namn + ' solved the word! +' + p + (n ? ' · ' + n + ' in a row' : '')],
    [/^(\d+) poäng · ny bokstav om (\d+) s$/, '$1 points · new letter in $2 s'],
    [/^(\d+) poäng · ordet visas om (\d+) s$/, '$1 points · the word is shown in $2 s'],
    [/^(\d+) i rad$/, '$1 in a row'],
    // Fiska (2026-12-11). Fångstens namn i "Kvällens fisk" är redan engelskt (fiska.js NAMN_EN).
    [/^Kvällens fisk: (.+) ger dubbla poäng$/, "Tonight's fish: $1 gives double points"],
    [/^Ny kvällens fisk: (.+) ×2$/, "New fish of the night: $1 ×2"],
    [/^!album visar dina arter av (\d+)$/, '!album shows your species out of $1'],
    [/^Ett kast var (\d+):e sekund per person$/, 'One cast every $1 seconds per person'],
    [/^(.+) har guldbete till nästa kast$/, '$1 has gold bait for the next cast'],
    [/^(.+) har hela albumet!$/, '$1 has the whole album!'],
    [/^(.+) har alla (vanliga|ovanliga|sällsynta|legendariska)!$/, (_, namn, s) => namn + ' has all the ' + SALL_EN[s] + ' ones!'],
    [/^(\d+) (vanlig|vanliga|ovanlig|ovanliga|sällsynt|sällsynta|legendarisk|legendariska)$/, (_, n, s) => n + ' ' + SALL_EN[s]],
    [/^Ny art (\d+)\/(\d+)$/, 'New kind $1/$2'],
    [/^(\d+)\/(\d+) arter$/, '$1/$2 species'],
    [/^Tävling (\d+) · (\d+:\d\d)$/, 'Contest $1 · $2'],
    [/^TÄVLING (\d+) · SLUTSIGNAL$/, 'CONTEST $1 · FINAL WHISTLE'],
    [/^\+(\d+) p var$/, '+$1 p each'],
    [/^till alla (\d+) som tappade$/, 'to all $1 who tapped'],
    [/^Chatten drog (\d+) av (\d+)$/, 'The chat pulled $1 of $2'],
    [/^(\d+) p från storfisken$/, '$1 p from the big fish'],
    [/^(\d+) p · (\d+):[ae] ikväll$/, (_, p, n) => p + ' p · ' + n + ({ 1: 'st', 2: 'nd', 3: 'rd' }[(n % 100 >= 11 && n % 100 <= 13) ? 0 : n % 10] || 'th') + ' tonight'],
    [/^(\d+) i kö$/, '$1 in queue'],
    [/^vänta (\d+) s$/, 'wait $1 s'],
    [/^(\d+)(?:,(\d+))? (k?g) · (\d+) poäng$/, (_, h, d, e, p) => h + (d ? '.' + d : '') + ' ' + e + ' · ' + p + ' points'],
  ];

  window.VyraSprakWidgetEn = { text, monster };
})();
