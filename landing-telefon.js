// landing-telefon.js — startsidans telefon (2026-12-01, Davids beslut: "lägger vi våra widget i den
// video ska förklara allt där").
//
// Telefonen är en TikTok LIVE i miniatyr. Två lager:
//   1. VYRA — de RIKTIGA widgetarna, i en inbäddad ram med studio.html?overlay=1&demo=1. Demoläget
//      (vyra-demo-lage.js) stänger lagring och nätverk där, så besökarens egen layout aldrig rörs.
//      Den här filen skickar händelser dit med postMessage, bara till samma adress.
//   2. TikTok — det tittarna ser oavsett VYRA: tittarantal, chatt och hjärtan. Allt här är exempel,
//      och sidan säger det.
//
// Två sätt att få saker att hända: heron spelar av sig själv, och kvällens steg spelas när man
// scrollar förbi dem. Det finns ingen provgåva-knapp: varje widget visas med den händelse som tänder
// den i en riktig sändning (David 2026-12-03). Top Gift visar Lion med gåvans ikon, inte dess video.
//
// Ramen laddas först när sidan är klar (studion är tung), och vid reducerad rörelse spelar heron inte
// av sig själv och inga hjärtan stiger — stegen fungerar som vanligt.
(function (root) {
  'use strict';
  var doc = root.document;
  var telefon = doc.querySelector('[data-telefon]');
  if (!telefon) return;

  var lugn = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (sel) { return telefon.querySelector(sel); };
  var ram = $('[data-telefon-ram]'), chatt = $('[data-telefon-chatt]'), hjartan = $('[data-telefon-hjartan]');
  var tittareEl = $('[data-telefon-tittare]'), widgetEl = $('[data-telefon-widget]'), matchEl = $('[data-telefon-match]');
  var figur = $('.telefon'), statusEl = $('[data-telefon-status]'), lageEl = $('[data-telefon-lage]');
  var redo = false, ko = [], stillbild = false;

  // ---- VYRA-lagret ---------------------------------------------------------------------------------
  function skicka(handelse, data) {
    var m = Object.assign({ vyraDemo: handelse }, data || {});
    if (!redo) { ko.push(m); return; }
    ram.contentWindow.postMessage(m, root.location.origin);
  }
  root.addEventListener('message', function (e) {
    if (e.origin !== root.location.origin || e.source !== (ram && ram.contentWindow) || !e.data) return;
    if (e.data.vyraDemoLive) { liveSvar(e.data.vyraDemoLive); return; }
    if (!e.data.vyraDemoRedo) return;
    redo = true;
    telefon.classList.add('telefon-redo');
    while (ko.length) ram.contentWindow.postMessage(ko.shift(), root.location.origin);
    // Heronslingan börjar först nu, i 19:55-läget, så att hela uppbyggnaden syns i telefonen.
    if (!lugn) heroBorja();
    // Startades demon med ett tryck när kvällen redan tagit över telefonen spelas stegen som står i raden.
    if (kvallMobil) { spelat = null; spela(iRad || steg[0]); }
    // REDUCERAD RÖRELSE. Overlayn visar en widget först när den fått sin första händelse
    // (overlay-aktivering.js), och utan slingan kommer ingen — telefonen blev en tom silhuett. Första
    // widgeten (Top Like) läggs dit en gång och står stilla; stegen fungerar som vanligt när man
    // scrollar. Telefonen går live först när demon svarat (gaLive).
    if (lugn && !stillbild) { stillbild = true; STEG.toplike(); }
  });
  function laddaRam() { if (ram && !ram.src) ram.src = ram.getAttribute('data-src'); }
  // STILLBILD TILLS TRYCK PÅ TELEFON (David 2026-12-22, ersätter beslutet 2026-12-03 att en widget ska
  // spela direkt). Demon är hela studionära: på en mobil med strypt processor låste den sidan 1,2–1,6 s
  // (längsta uppgift 0,6–0,8 s) medan besökaren försökte trycka på Testa 3 dagar gratis; utan demon
  // ~0. På smal skärm visar telefonen därför en stillbild av Top Like (samma läge som heron börjar i)
  // och laddar demon först när någon trycker på telefonen eller på ett steg i kvällen. Dator som förut.
  var stillbildEl = $('[data-telefon-stillbild]'), spelaKnapp = $('[data-telefon-spela]');
  var vantarPaTryck = !!(stillbildEl && root.matchMedia && root.matchMedia('(max-width: 900px)').matches);
  function startaDemo() {
    if (!vantarPaTryck) return;
    vantarPaTryck = false;
    telefon.classList.add('telefon-startad');
    if (spelaKnapp) spelaKnapp.hidden = true;
    laddaRam();
  }
  if (vantarPaTryck) {
    telefon.classList.add('telefon-stillbild-lage');
    telefon.addEventListener('click', startaDemo);
  } else if (doc.readyState === 'complete') setTimeout(laddaRam, 300);
  else root.addEventListener('load', function () { setTimeout(laddaRam, 300); });

  // ---- TikTok-lagret ---------------------------------------------------------------------------------
  var slump = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  // Chatten skrivs på besökarens språk (vyra-sprak.js översätter bara text som står på sidan från början).
  var kod = function () { return (root.VyraLang && root.VyraLang.current && root.VyraLang.current()) || 'sv'; };
  var en = function () { return !!(root.VyraLang && root.VyraLang.current && root.VyraLang.current() !== 'sv'); };
  // CHATTEN FÖLJER KVÄLLEN (granskningen 2026-12-03, tolfte varvet). Repliker drogs slumpvis ur en
  // gemensam påse, så "kör en battle!" kunde stå efter att matchen tagit slut och två körningar
  // aldrig såg likadana ut. Nu har varje steg sina egna repliker som passar händelsen, i fast
  // ordning: steget börjar med de tre första, och sedan kommer en ny var 1,9:e sekund. Varje replik
  // ryms på en rad i telefonens chatt (sjunde varvet).
  var RADER = {
    toplike: [['kim', 'god kväll allihop', 'evening everyone', 'buenas noches a todos', 'boa noite, gente', 'guten Abend zusammen', 'herkese iyi akşamlar', 'god kveld alle sammen', 'hyvää iltaa kaikille', 'καλησπέρα σε όλους'], ['omar', 'ljudet är perfekt ikväll', 'the sound is perfect tonight', 'el sonido está perfecto hoy', 'o som tá perfeito hoje', 'der Ton ist heute perfekt', 'bu akşam ses harika', 'lyden er perfekt i kveld', 'ääni on täydellinen tänään', 'ο ήχος είναι τέλειος απόψε'],
      ['ella', 'tog med en kompis hit', 'brought a friend along', 'traje a un amigo', 'trouxe um amigo', 'hab jemanden mitgebracht', 'bir arkadaşımı getirdim', 'tok med en venn hit', 'toin kaverin mukaan', 'έφερα κι έναν φίλο'], ['theo', 'trycker likes för fullt', 'tapping likes like crazy', 'dando Me gusta sin parar', 'curtindo sem parar', 'tippe Likes ohne Ende', 'durmadan beğeniyorum', 'trykker likes for fullt', 'tykkään täysillä', 'πατάω like ασταμάτητα'],
      ['lina', 'heja mira!', 'go mira!', '¡vamos mira!', 'vai mira!', 'los mira!', 'hadi mira!', 'heia mira!', 'hyvä mira!', 'πάμε mira!'], ['alex', 'följer nu!', 'following now!', '¡ya te sigo!', 'já tô seguindo!', 'folge jetzt!', 'takip ettim!', 'følger nå!', 'seuraan nyt!', 'έκανα follow!']],
    topgift: [['noah', 'hej från Göteborg', 'hi from London', 'hola desde México', 'oi de São Paulo', 'Grüße aus Hamburg', "İzmir'den selamlar", 'hei fra Bergen', 'terveisiä Tampereelta', 'χαιρετίσματα από Θεσσαλονίκη'], ['ella', 'första gången här', 'first time here', 'primera vez aquí', 'primeira vez aqui', 'zum ersten Mal hier', 'ilk defa buradayım', 'første gang her', 'ekaa kertaa täällä', 'πρώτη φορά εδώ'],
      ['kim', 'vänta, en Lion?!', 'wait, a Lion?!', 'espera, ¿un Lion?!', 'pera, um Lion?!', 'Moment, ein Lion?!', 'dur, Lion mu?!', 'vent, en Lion?!', 'hetkinen, Lion?!', 'περίμενε, Lion;!'], ['omar', 'sara alltså', 'sara though', 'qué grande sara', 'a sara é demais', 'sara ist der Hammer', 'sara bambaşka', 'sara, altså', 'sara on huippu', 'η sara είναι τρομερή'],
      ['theo', 'heja sara!', 'go sara!', '¡vamos sara!', 'vai sara!', 'los sara!', 'helal sara!', 'heia sara!', 'hyvä sara!', 'πάμε sara!'], ['lina', 'ett helt lejon!', 'a whole lion!', '¡un león entero!', 'um leão inteiro!', 'ein ganzer Löwe!', 'koca bir aslan!', 'en hel løve!', 'kokonainen leijona!', 'ολόκληρο λιοντάρι!']],
    streak: [['alex', 'snygg overlay', 'nice overlay', 'qué buen overlay', 'que overlay lindo', 'schönes Overlay', 'overlay çok güzel', 'fin overlay', 'hieno overlay', 'ωραίο overlay'], ['kim', 'leo slutar inte', 'leo is not stopping', 'leo no para', 'o leo não para', 'leo hört nicht auf', 'leo durmuyor', 'leo stopper ikke', 'leo ei lopeta', 'ο leo δεν σταματάει'],
      ['ella', 'rosorna bara kommer', 'the roses keep coming', 'siguen llegando rosas', 'é rosa que não acaba', 'es regnet Rosen', 'güller bitmiyor', 'rosene bare kommer', 'ruusuja vain tulee', 'βρέχει τριαντάφυλλα'], ['omar', 'hur många nu?', 'how many now?', '¿cuántas van?', 'já são quantas?', 'wie viele sind es jetzt?', 'kaç oldu?', 'hvor mange nå?', 'montako nyt?', 'πόσα έχουμε τώρα;'],
      ['noah', 'skickar en ros snart', 'sending a rose soon', 'ya envío una rosa', 'já mando uma rosa', 'ich schick gleich eine Rose', 'ben de gül atacağım', 'sender en rose snart', 'lähetän kohta ruusun', 'στέλνω rose σε λίγο'], ['lina', 'haha leo', 'haha leo', 'jaja leo', 'kkkk leo', 'haha leo', 'haha leo', 'haha leo', 'haha leo', 'χαχα leo']],
    paket: [['theo', 'äntligen battle', 'battle time', 'por fin batalla', 'finalmente batalha', 'endlich Battle', 'sonunda savaş', 'endelig battle', 'vihdoin battle', 'επιτέλους battle'], ['ella', 'nu kör vi!', "let's go!", '¡vamos con todo!', 'vamos com tudo!', "auf geht's!", 'hadi başlıyoruz!', 'nå kjører vi!', 'nyt mennään!', 'πάμε τώρα!'],
      ['kim', 'tryck tryck tryck', 'tap tap tap', 'toca toca toca', 'toca toca toca', 'tippen tippen tippen', 'dokun dokun dokun', 'trykk trykk trykk', 'näpytä näpytä näpytä', 'πάτα πάτα πάτα'], ['omar', 'vi tar den här', "we've got this", 'esta la ganamos', 'essa é nossa', 'das holen wir uns', 'bu bizim', 'denne tar vi', 'tämä on meidän', 'αυτό είναι δικό μας'],
      ['lina', 'hälsningar från Malmö', 'greetings from Leeds', 'saludos desde Bogotá', 'oi de Salvador', 'Grüße aus Köln', "Ankara'dan selamlar", 'hilsen fra Trondheim', 'terveisiä Turusta', 'χαιρετίσματα από Πάτρα'], ['alex', 'ge allt nu', 'give it everything', 'denlo todo', 'deem tudo agora', 'jetzt alles geben', 'her şeyinizi verin', 'gi alt nå', 'antakaa kaikkenne', 'δώστε τα όλα τώρα']],
    mvp: [['ella', 'gg!', 'gg!', '¡gg!', 'gg!', 'gg!', 'gg!', 'gg!', 'gg!', 'gg!'], ['kim', 'grattis leo!', 'congrats leo!', '¡felicidades leo!', 'parabéns leo!', 'Glückwunsch leo!', 'tebrikler leo!', 'gratulerer leo!', 'onnea leo!', 'συγχαρητήρια leo!'],
      ['omar', 'vilken match', 'what a battle', 'qué batalla', 'que batalha', 'was für ein Battle', 'ne savaştı ama', 'for en battle', 'mikä battle', 'τι battle ήταν αυτό'], ['theo', 'leo bar oss', 'leo carried us', 'leo nos salvó', 'o leo salvou a gente', 'leo hat uns getragen', 'leo bizi taşıdı', 'leo bar oss', 'leo kantoi meidät', 'ο leo μας κουβάλησε'],
      ['lina', 'jag skakar fortfarande', 'still shaking', 'sigo temblando', 'ainda tô tremendo', 'ich zittere noch', 'hâlâ titriyorum', 'jeg skjelver fortsatt', 'tärisen vieläkin', 'ακόμα τρέμω'], ['noah', 'gg wp', 'gg wp', 'gg wp', 'gg wp', 'gg wp', 'gg wp', 'gg wp', 'gg wp', 'gg wp']],
    fl50: [['kim', 'nivå 50, wow', 'level 50, wow', 'nivel 50, wow', 'nível 50, uau', 'Level 50, wow', '50. seviye, vay', 'nivå 50, wow', 'taso 50, vau', 'επίπεδο 50, ουάου'], ['ella', 'grattis noah!', 'congrats noah!', '¡felicidades noah!', 'parabéns noah!', 'Glückwunsch noah!', 'tebrikler noah!', 'gratulerer noah!', 'onnea noah!', 'συγχαρητήρια noah!'],
      ['alex', 'noah har varit här länge', 'noah has been here for ages', 'noah lleva mucho aquí', 'o noah tá aqui faz tempo', 'noah ist schon ewig dabei', 'noah uzun zamandır burada', 'noah har vært her lenge', 'noah on ollut täällä pitkään', 'ο noah είναι χρόνια εδώ'], ['omar', 'snyggt kort', 'nice card', 'qué linda tarjeta', 'que cartão lindo', 'schöne Karte', 'kart çok güzel', 'fint kort', 'hieno kortti', 'ωραία κάρτα'],
      ['lina', 'heja fanklubben', 'go fan club', 'arriba el club de fans', 'viva o fã-clube', 'auf den Fanclub!', 'yaşasın fan kulübü', 'heia fanklubben', 'hyvä faniklubi', 'πάμε fan club'], ['theo', 'heja noah', 'go noah', 'vamos noah', 'vai noah', 'los noah', 'hadi noah', 'heia noah', 'hyvä noah', 'πάμε noah']],
    gifter: [['ella', 'leo igen!', 'leo again!', '¡leo otra vez!', 'o leo de novo!', 'schon wieder leo!', 'yine leo!', 'leo igjen!', 'taas leo!', 'πάλι ο leo!'], ['kim', 'grattis till nivån', 'congrats on the level', 'felicidades por el nivel', 'parabéns pelo nível', 'Glückwunsch zum Level', 'yeni seviyen kutlu olsun', 'gratulerer med nivået', 'onnea uudesta tasosta', 'συγχαρητήρια για το επίπεδο'],
      ['omar', 'vilken kväll för leo', 'what a night for leo', 'qué noche para leo', 'que noite pro leo', 'was für ein Abend für leo', "leo'nun gecesi", 'for en kveld for leo', 'mikä ilta leolle', 'τι βραδιά για τον leo'], ['noah', 'snyggt leo', 'nice one leo', 'bien hecho leo', 'mandou bem leo', 'stark, leo', 'bravo leo', 'bra, leo', 'hienoa leo', 'μπράβο leo'],
      ['lina', 'vad har jag missat?', 'what did I miss?', '¿qué me perdí?', 'o que eu perdi?', 'was hab ich verpasst?', 'ne kaçırdım?', 'hva har jeg gått glipp av?', 'mitä missasin?', 'τι έχασα;'], ['alex', 'haha', 'haha', 'jaja', 'kkkk', 'haha', 'haha', 'haha', 'haha', 'χαχα']],
    fan: [['kim', 'grattis mira!', 'congrats mira!', '¡felicidades mira!', 'parabéns mira!', 'Glückwunsch mira!', 'tebrikler mira!', 'gratulerer mira!', 'onnea mira!', 'συγχαρητήρια mira!'], ['theo', 'mira klättrar', 'mira is climbing', 'mira va subiendo', 'a mira tá subindo', 'mira steigt auf', 'mira yükseliyor', 'mira klatrer', 'mira nousee', 'η mira ανεβαίνει'],
      ['ella', 'jag är också med', "I'm in it too", 'yo también estoy', 'eu também tô', 'ich bin auch dabei', 'ben de varım', 'jeg er også med', 'minäkin olen mukana', 'είμαι κι εγώ μέσα'], ['omar', 'mysig stämning här', 'cosy vibe in here', 'qué buen ambiente', 'que clima bom aqui', 'gemütlich hier', 'ortam çok güzel', 'koselig stemning her', 'kiva tunnelma täällä', 'ωραία ατμόσφαιρα εδώ'],
      ['noah', 'du låter glad ikväll', 'you sound happy tonight', 'se te oye feliz hoy', 'você tá feliz hoje', 'du klingst heute gut gelaunt', 'bu akşam neşelisin', 'du høres glad ut i kveld', 'kuulostat iloiselta tänään', 'χαρούμενη φωνή απόψε'], ['lina', 'hej från Umeå', 'hi from Dublin', 'hola desde Lima', 'oi de Recife', 'Grüße aus Wien', "Bursa'dan selamlar", 'hei fra Tromsø', 'terveisiä Oulusta', 'χαιρετίσματα από Κρήτη']],
    guardian: [['ella', 'elin!', 'elin!', '¡elin!', 'elin!', 'elin!', 'elin!', 'elin!', 'elin!', 'elin!'], ['omar', 'välkommen elin', 'welcome elin', 'bienvenida elin', 'bem-vinda elin', 'willkommen elin', 'hoş geldin elin', 'velkommen elin', 'tervetuloa elin', 'καλώς ήρθες elin'],
      ['kim', 'snyggt emblem', 'nice emblem', 'qué lindo emblema', 'que emblema lindo', 'schönes Emblem', 'amblem çok güzel', 'fint emblem', 'hieno tunnus', 'ωραίο έμβλημα'], ['theo', 'vilken avslutning', 'what an ending', 'qué final', 'que final', 'was für ein Finale', 'ne final ama', 'for en avslutning', 'mikä lopetus', 'τι φινάλε'],
      ['noah', 'hur länge kör du ikväll?', 'how long are you live tonight?', '¿hasta qué hora sigues?', 'fica até que horas?', 'wie lange streamst du heute?', 'kaça kadar yayındasın?', 'hvor lenge kjører du i kveld?', 'kuinka pitkään olet livenä?', 'μέχρι πότε θα είσαι live;'], ['alex', 'tack för ikväll', 'thanks for tonight', 'gracias por hoy', 'valeu por hoje', 'danke für heute', 'bu akşam için sağ ol', 'takk for i kveld', 'kiitos tästä illasta', 'ευχαριστούμε για απόψε']]
  };
  var T = {
    skickade: { sv: 'skickade', en: 'sent', es: 'envió', pt: 'enviou', de: 'sendet', tr: 'gönderdi', no: 'sendte', fi: 'lähetti', el: 'έστειλε' },
    likes: { sv: 'tryckte 480 likes', en: 'tapped 480 likes', es: 'dio 480 Me gusta', pt: 'deu 480 curtidas', de: 'hat 480 Likes getippt', tr: '480 beğeni gönderdi', no: 'trykket 480 likes', fi: 'antoi 480 tykkäystä', el: 'πάτησε 480 likes' },
    match: { sv: 'Matchen har börjat', en: 'The battle has started', es: 'Empezó la batalla', pt: 'A batalha começou', de: 'Das Battle hat begonnen', tr: 'Savaş başladı', no: 'Battlen har begynt', fi: 'Battle on alkanut', el: 'Το battle ξεκίνησε' },
    mvp: { sv: 'blev matchens MVP', en: 'became MVP of the battle', es: 'fue MVP de la batalla', pt: 'foi MVP da batalha', de: 'ist MVP des Battles', tr: "savaşın MVP'si oldu", no: 'ble battlens MVP', fi: 'on battlen MVP', el: 'έγινε MVP του battle' },
    fl50: { sv: 'nådde nivå 50 i fanklubben', en: 'reached level 50 in the fan club', es: 'llegó al nivel 50 del club de fans', pt: 'chegou ao nível 50 do fã-clube', de: 'hat Level 50 im Fanclub erreicht', tr: 'fan kulübünde 50. seviyeye ulaştı', no: 'nådde nivå 50 i fanklubben', fi: 'saavutti faniklubissa tason 50', el: 'έφτασε στο επίπεδο 50 του fan club' },
    guardian: { sv: 'kom in som din Beskyddare', en: 'joined as your Guardian', es: 'llegó como tu Guardian', pt: 'entrou como seu Guardian', de: 'ist als dein Guardian da', tr: "Guardian'ın olarak geldi", no: 'kom inn som din Guardian', fi: 'saapui Guardianinasi', el: 'μπήκε ως Guardian σου' },
    gifter: { sv: 'gick upp en gåvonivå', en: 'went up a gifter level', es: 'subió de nivel de regalos', pt: 'subiu de nível de presenteador', de: 'ist ein Gifter-Level aufgestiegen', tr: 'hediye seviyesi atladı', no: 'gikk opp et gavenivå', fi: 'nousi lahjatason', el: 'ανέβηκε επίπεδο δώρων' },
    fan: { sv: 'gick upp en fanklubbsnivå', en: 'went up a fan club level', es: 'subió de nivel en el club de fans', pt: 'subiu de nível no fã-clube', de: 'ist ein Fan-Level aufgestiegen', tr: 'fan seviyesi atladı', no: 'gikk opp et fanklubbnivå', fi: 'nousi faniklubin tason', el: 'ανέβηκε επίπεδο στο fan club' },
    hej: { sv: 'hej hej!', en: 'hey hey!', es: '¡hola hola!', pt: 'oi oi!', de: 'hallo hallo!', tr: 'selam selam!', no: 'hei hei!', fi: 'hei hei!', el: 'γεια γεια!' },
    liveNu: { sv: 'LIVE nu', en: 'LIVE now', es: 'LIVE ahora', pt: 'LIVE agora', de: 'Jetzt LIVE', tr: 'Şimdi LIVE', no: 'LIVE nå', fi: 'Nyt LIVE', el: 'LIVE τώρα' },
    matchSlut: { sv: 'Matchen slut', en: 'Battle over', es: 'Fin de la batalla', pt: 'Fim da batalha', de: 'Battle vorbei', tr: 'Savaş bitti', no: 'Battlen er slutt', fi: 'Battle ohi', el: 'Το battle τελείωσε' },
    // Widgetens namn i telefonen, bredvid EXEMPEL: samma namn som i studions katalog.
    w_toplike: { sv: 'Top Like', en: 'Top Like' },
    w_topgift: { sv: 'Top Gift', en: 'Top Gift' },
    w_streak: { sv: 'Top Streak', en: 'Top Streak' },
    w_paket: { sv: 'Battle-paket · Pink Princess', en: 'Battle pack · Pink Princess', es: 'Paquete de batalla · Pink Princess', pt: 'Pacote de batalha · Pink Princess', de: 'Battle-Paket · Pink Princess', tr: 'Savaş paketi · Pink Princess', no: 'Battle-pakke · Pink Princess', fi: 'Battle-paketti · Pink Princess', el: 'Πακέτο battle · Pink Princess' },
    w_mvp: { sv: 'Battle MVP', en: 'Battle MVP' },
    w_fl50: { sv: 'Fan Level 50', en: 'Fan Level 50' },
    w_gifter: { sv: 'Gifter Level Up', en: 'Gifter Level Up' },
    w_fan: { sv: 'Fan Level Up', en: 'Fan Level Up' },
    w_guardian: { sv: 'Beskyddare (Guardian)', en: 'Guardian' },
    inteLive: { sv: 'Inte live än', en: 'Not live yet', es: 'Aún no en LIVE', pt: 'Ainda não em LIVE', de: 'Noch nicht live', tr: 'Henüz LIVE değil', no: 'Ikke live ennå', fi: 'Ei vielä livenä', el: 'Όχι ακόμα live' },
    lage: { sv: 'Overlay-länken ligger i OBS. Inget syns förrän något händer i din LIVE.', en: 'The overlay link is in OBS. Nothing shows until something happens in your LIVE.', es: 'El enlace del overlay está en OBS. No se ve nada hasta que pase algo en tu LIVE.', pt: 'O link do overlay está no OBS. Nada aparece até acontecer algo na sua LIVE.', de: 'Der Overlay-Link ist in OBS. Es erscheint erst etwas, wenn in deinem LIVE etwas passiert.', tr: "Overlay bağlantısı OBS'te. LIVE yayınında bir şey olana kadar hiçbir şey görünmez.", no: 'Overlay-lenken ligger i OBS. Ingenting vises før noe skjer i LIVE-en din.', fi: 'Overlay-linkki on OBS:ssä. Mitään ei näy, ennen kuin LIVEssäsi tapahtuu jotain.', el: 'Ο σύνδεσμος του overlay είναι στο OBS. Τίποτα δεν φαίνεται μέχρι να συμβεί κάτι στο LIVE σου.' }
  };
  var t = function (k) { return T[k][kod()] || T[k].en; };
  var radSteg = 'toplike', radNr = 0;
  function nastaRepliker() {
    var lista = RADER[radSteg] || RADER.toplike, r = lista[radNr++ % lista.length];
    chattrad('@' + r[0], r[{ sv: 1, es: 3, pt: 4, de: 5, tr: 6, no: 7, fi: 8, el: 9 }[kod()] || 2]);
  }
  // Ett nytt steg börjar sin egen chatt (gaLive).
  function chattFor(steg) {
    radSteg = RADER[steg] ? steg : 'toplike'; radNr = 0;
    if (!chatt) return;
    chatt.textContent = '';
    if (live) for (var i = 0; i < 3; i++) nastaRepliker();
  }
  // STEGETS RAD STÅR KVAR (granskningen 2026-12-03, tionde varvet). "@sara skickade Lion" rullade
  // bort under Lion-steget när vanliga repliker kom. Systemraden för stegets händelse står kvar tills
  // nästa steg; vanliga repliker rullar förbi ovanför den.
  function chattrad(vem, text, system) {
    if (!chatt) return;
    var li = doc.createElement('li'); if (system) li.className = 'system';
    // En händelse utan avsändare (matchstarten) står utan namn, som TikToks egna rader.
    if (vem) { var b = doc.createElement('b'); b.textContent = vem; li.append(b, doc.createTextNode(' ' + text)); }
    else { li.classList.add('handelse'); li.textContent = text; }
    var fast = chatt.querySelector('li.fast');
    if (system) { if (fast) fast.classList.remove('fast'); li.classList.add('fast'); chatt.append(li); }
    else if (fast) chatt.insertBefore(li, fast); else chatt.append(li);
    while (chatt.children.length > 4) {
      var forst = chatt.firstChild;
      chatt.removeChild(forst.classList.contains('fast') ? forst.nextSibling : forst);
    }
  }
  function slappRad() { var fast = chatt && chatt.querySelector('li.fast'); if (fast) fast.classList.remove('fast'); }
  // Widgetens namn bredvid EXEMPEL, så att man ser vilken widget som tänts (tionde varvet: Top Gift
  // syntes inte som Top Gift).
  function visaNamn(widget) {
    if (!widgetEl) return;
    widgetEl.textContent = widget ? t('w_' + widget) : '';
    widgetEl.hidden = !widget;
  }
  // MATCHEN I TIKTOK-LAGRET. Under en battle delar TikTok skärmen i två sidor och ritar matchstapeln
  // med båda sidornas poäng och tiden som är kvar — det är TikToks egen bild, inte VYRA:s, så den
  // står i TikTok-lagret som chatten och tittarantalet. Exempel, som allt annat i det lagret.
  var matchTimer = null;
  function match(lage) {
    clearInterval(matchTimer); matchTimer = null;
    if (!matchEl) return;
    figur && figur.classList.toggle('telefon-match', !!lage);
    matchEl.hidden = !lage;
    if (!lage) return;
    var tid = matchEl.querySelector('[data-match-tid]'), oss = matchEl.querySelector('[data-match-oss]'), dem = matchEl.querySelector('[data-match-dem]');
    var stapel = matchEl.querySelector('[data-match-stapel]');
    var satt = function (a, b) {
      oss.textContent = a.toLocaleString('sv-SE'); dem.textContent = b.toLocaleString('sv-SE');
      stapel.style.setProperty('--andel', (a + b ? Math.round(100 * a / (a + b)) : 50) + '%');
    };
    if (lage.slut) { tid.textContent = t('matchSlut'); satt(lage.oss, lage.dem); return; }
    // Tiden står still på stegets egen tid (tolfte varvet: 4:57 i en körning, 4:56 i en annan).
    var kvar = lage.kvar || 300;
    satt(0, 0);
    tid.textContent = Math.floor(kvar / 60) + ':' + String(kvar % 60).padStart(2, '0');
  }
  // LIVE ELLER INTE (granskningen 2026-12-03, fjärde varvet). Vid 19:55 är man inte live än: ingen
  // LIVE-bricka, inga tittare, ingen chatt, inga hjärtan — och overlayn är tom. Allt annat är live.
  var live = true;
  function sattLive(pa) {
    if (live === pa) return;
    live = pa;
    if (figur) figur.classList.toggle('telefon-fore', !pa);
    // Klassen markerar 19:55-läget (inte live än) på scenen runt telefonen.
    telefon.classList.toggle('telefon-scen-fore', !pa);
    if (statusEl) statusEl.textContent = t(pa ? 'liveNu' : 'inteLive');
    if (lageEl) { lageEl.textContent = t('lage'); lageEl.hidden = pa; }
    if (!pa && chatt) chatt.textContent = '';
    if (!pa) { visaNamn(null); match(null); }
    if (!pa && hjartan) hjartan.textContent = '';
    if (pa) fyllChatt();
  }
  // ALDRIG LIVE MED TOM OVERLAY (granskningen 2026-12-03, nionde varvet). Overlayn visar en widget
  // först vid dess första händelse, så telefonen kunde stå "LIVE nu" med en tom skärm. Nu går
  // telefonen live i ett enda steg: demon nollställer, tar emot stegets händelser och sätter fokus i
  // samma uppgift ('live', vyra-demo.js), och svarar först när widgeten i fokus syns. Först på svaret
  // byter telefonen till "LIVE nu" (och sedan körs `sedan`: chattraden och händelserna som följer).
  // Ett senare steg som hinner före svaret tar över (vantarLive töms), så ett gammalt svar aldrig gör
  // telefonen live i fel steg.
  var vantarLive = null, liveNr = 0;
  function gaLive(widget, handelser, sedan) {
    var id = ++liveNr;
    vantarLive = { id: id, sedan: sedan, widget: widget };
    slappRad();
    chattFor(widget);
    sattTittare(widget);
    if (widget !== 'paket' && widget !== 'mvp') match(null);
    skicka('live', { id: id, widget: widget, handelser: handelser });
  }
  function liveSvar(id) {
    if (!vantarLive || vantarLive.id !== id) return;
    // Stillbilden ligger kvar tills demon visar en widget, så att telefonen aldrig står tom emellan.
    telefon.classList.add('telefon-spelar');
    var f = vantarLive.sedan, w = vantarLive.widget; vantarLive = null;
    sattLive(true);
    visaNamn(w);
    if (typeof f === 'function') f();
  }
  // CHATTEN BÖRJAR INTE TOM (granskningen 2026-12-03, sjunde varvet). När telefonen gick live stod
  // en eller två rader längst ned och ett hål ovanför dem i 20:14. En LIVE som pågått en stund har
  // redan en chatt: tre vanliga rader (samma väljare, inga upprepningar) står där från början.
  function fyllChatt() {
    if (!chatt) return;
    while (chatt.children.length < 3) nastaRepliker();
  }
  // HJÄRTANA SPRIDS (femtonde varvet: upp till tre hjärtan var 0,8:e sekund, alla från samma punkt,
  // blev en grumlig klump ovanför hjärtknappen). Nu stiger högst fyra åt gången, ett i taget, och
  // vart och ett börjar i nästa av tre banor så att två hjärtan i rad aldrig startar på samma ställe.
  var HJARTBANOR = [0, 13, 6], hjartBana = 0;
  function hjarta() {
    if (lugn || !hjartan) return;
    if (!live || hjartan.children.length >= 4) return;
    var i = doc.createElement('i'); i.textContent = '♥';
    i.style.color = slump(['#ff2e63', '#ff7aa0', '#ffb02e', '#3fb8ff']);
    i.style.left = (HJARTBANOR[hjartBana++ % HJARTBANOR.length] + 2) + 'px';
    i.style.setProperty('--x', (Math.random() * 12 - 6) + 'px');
    hjartan.append(i); setTimeout(function () { i.remove(); }, 2700);
  }
  // ---- Händelserna -----------------------------------------------------------------------------------
  // EN HÄNDELSE TÄNDER EN WIDGET (David 2026-12-03: "jag vill inte alla ska synas samtigt som den gör
  // kao skicka lion så kommer top gift med lion spelar upp och vem som skickar den, matchen tar slut
  // mvp lyser upp och om de levlar ska du lyssa upp gardian kommer in den ska lyssa upp top like ska
  // vissa hur ramarna snurrar och alternativ och det som är viktigt att vi har battel paket också").
  // Varje steg skickar den händelse som tänder widgeten i en riktig sändning, och telefonen zoomar
  // in på just den widgeten; resten syns inte (fokus i vyra-demo.js).
  //
  // KVÄLLEN ÄR ETT FACIT, INTE EN SUMMA (granskningen 2026-12-03, tredje varvet). Varje steg
  // nollställer demon och spelar sin egen händelse, så att telefonen visar exakt det texten säger.
  //
  // Nivåerna är desamma varje gång steget spelas (Gifter 24 → 25, Fan Level 12; elfte varvet): demon
  // låter nivåsessionerna glömma tidigare höjningar vid varje steg (vyra-demo.js nollstall). Matchernas
  // id är nya varje gång, så att battle-sessionen räknar varje match för sig.
  var ORDNING = ['toplike', 'topgift', 'streak', 'paket', 'mvp', 'fl50', 'gifter', 'fan', 'guardian'];
  var matchNr = 0;
  var stegTimers = [];
  var sen = function (ms, f) { stegTimers.push(setTimeout(f, ms)); };
  function rensaSteg() { stegTimers.forEach(clearTimeout); stegTimers = []; }
  // Väntar tills Top Like i telefonen visar `namn` först med `antal`. Ramen är samma adress som sidan, så den går
  // att läsa. Står listan inte där inom 4 s kommer ingen chattrad — hellre ingen rad än en som inte
  // stämmer med listan.
  function narEtta(namn, antal, f) {
    var forsok = 0;
    (function koll() {
      var etta = null;
      try { etta = ram.contentDocument.querySelector('.vyra-toplike .tl-plats.p1'); } catch (e) { etta = null; }
      var n = etta && etta.querySelector('.tl-namn'), a = etta && etta.querySelector('.tl-antal');
      if (n && a && n.textContent.trim() === namn && a.textContent.replace(/\D/g, '') === String(antal)) { sen(200, f); return; }
      if (++forsok < 40) sen(100, koll);
    })();
  }
  var STEG = {
    obs: function () { rensaSteg(); vantarLive = null; sattLive(false); skicka('tom'); },
    // Top Like: @mira leder med 480 likes före sara och leo. Ramen är guld hela steget.
    toplike: function () {
      rensaSteg();
      // SAMMA SLUTLÄGE I VARJE BILD (fjortonde varvet). Listan började med mira trea på 320 och lät
      // henne gå om; en bild tagen i början av heron och en tagen i 20:02 visade då två olika listor
      // från samma kväll. Nu står mira etta med 480 från första bildrutan, i heron och i kvällen.
      // Chattraden "@mira tryckte 480 likes" kommer först när listan i telefonen visar just det.
      gaLive('toplike', [['likes', { lista: [['mira', 480], ['sara', 420], ['leo', 380]] }]], function () {
        narEtta('mira', 480, function () { chattrad('@mira', t('likes'), true); });
      });
    },
    // Top Gift tänds när Lion kommer: gåvosidan visar TikToks Lion-ikon och vem som skickade. Ingen
    // gåvovideo i telefonen (David 2026-12-03: videons beskurna lejonhuvud såg ut som ett fotoporträtt).
    topgift: function () {
      rensaSteg();
      gaLive('topgift', [['gava', { namn: 'sara', gava: 'Lion' }]], function () { chattrad('@sara', t('skickade') + ' Lion', true); });
    },
    streak: function () {
      rensaSteg();
      gaLive('streak', [['gava', { namn: 'leo', gava: 'Rose', antal: 6 }]], function () {
        [10, 14, 18].forEach(function (x, i) { sen(700 * (i + 1), function () { skicka('handelser', { lista: [['gava', { namn: 'leo', gava: 'Rose', antal: x }]] }); }); });
        sen(2100, function () { chattrad('@leo', t('skickade') + ' Rose ×18', true); });
      });
    },
    // Battle-paketet: matchen börjar, och paketet spelar sitt Tap Tap-klipp.
    paket: function () {
      rensaSteg();
      match({ kvar: 298 });
      gaLive('paket', [['battle', { status: 'start', id: 'match-' + (++matchNr) }]], function () { chattrad(null, t('match'), true); });
    },
    // Battle MVP: matchens gåvor räknas, och när matchen tar slut tänds MVP för den som gav mest.
    mvp: function () {
      rensaSteg();
      var id = 'match-' + (++matchNr);
      // Matchen är slut när MVP tänds: stapeln visar slutresultatet. Vår sida är matchens gåvor
      // (3 Galaxy à 1 000 och 5 Rose), och samma poäng går med slutet genom ingest.
      match({ slut: true, oss: 3005, dem: 1860 });
      gaLive('mvp', [['battle', { status: 'start', id: id, kvar: 20 }], ['gava', { namn: 'leo', gava: 'Galaxy', antal: 3 }],
        ['gava', { namn: 'sara', gava: 'Rose', antal: 5 }], ['battle', { status: 'end', id: id, oss: 3005, dem: 1860 }]], function () { chattrad('@leo', t('mvp'), true); });
    },
    fl50: function () {
      rensaSteg();
      gaLive('fl50', [['fl50', { namn: 'noah' }]], function () { chattrad('@noah', t('fl50'), true); });
    },
    gifter: function () {
      rensaSteg();
      gaLive('gifter', [['gifter', { namn: 'leo', niva: 25 }]], function () { chattrad('@leo', t('gifter'), true); });
    },
    fan: function () {
      rensaSteg();
      gaLive('fan', [['fan', { namn: 'mira', niva: 12 }]], function () { chattrad('@mira', t('fan'), true); });
    },
    guardian: function () {
      rensaSteg();
      gaLive('guardian', [['guardian', { namn: 'elin' }]], function () { chattrad('@elin', t('guardian'), true); });
    }
  };

  // Bakgrundsliv i TikTok-lagret.
  // TITTARANTALET HÖR TILL STEGET (granskningen 2026-12-03, tolfte varvet). Det drev slumpvis, så
  // samma steg visade 1 335 i en körning och 1 313 i en annan. Nu har varje steg sitt eget antal, och
  // det stiger genom kvällen i stegens ordning — heron och kvällen är samma kväll.
  var TITTARE = { toplike: 1284, topgift: 1312, streak: 1338, paket: 1371, mvp: 1396, fl50: 1402, gifter: 1418, fan: 1433, guardian: 1450 };
  function sattTittare(widget) {
    if (tittareEl && TITTARE[widget]) tittareEl.textContent = TITTARE[widget].toLocaleString('sv-SE');
  }
  setInterval(function () { if (live) nastaRepliker(); }, 1900);
  setInterval(hjarta, 700);

  // HERON SPELAR EN EGEN SLINGA. Sjätte varvet lät den börja i 19:55-läget (tom overlay, inte live);
  // sedan tionde varvet börjar den direkt med Top Like, eftersom en tom telefon under "När gåvan
  // landar …" inte visade något. Den visar en widget i taget i kvällens ordning — aldrig alla på en
  // gång. Kommer man tillbaka till heron från kvällen börjar slingan om. Tiderna låter varje firande och klipp spela
  // klart (Guardian ~6,5 s, level up 6 s + utgång, MVP och battle-paketet ~7 s).
  //
  // HERON RÄKNAS SOM SYNLIG när minst 35 % av den syns — förut räckte en pixel (isIntersecting är sant
  // vid all överlappning, oavsett tröskel), så slingan spelade över kvällens steg så länge heron
  // skymtade ovanför. På telefon slutar heron dessutom gälla när kvällen börjat (kvallMobil).
  var HERO_TIDER = { toplike: 6200, topgift: 7000, streak: 4800, paket: 7000, mvp: 7600, fl50: 5000, gifter: 7400, fan: 7800, guardian: 7400 };
  var hero = doc.querySelector('[data-telefon-hero]'), heroSyns = true, kvallMobil = false;
  var iHero = function () { return heroSyns && !kvallMobil; };
  var varv = 0, varvTimers = [];
  function heroVarv(fran) {
    // Ett nytt varv avbryter det förra; fran = 'fore' börjar i 19:55-läget.
    varvTimers.forEach(clearTimeout); varvTimers = [];
    var mitt = ++varv;
    var vid = function (ms, f) { varvTimers.push(setTimeout(function () { if (mitt === varv && iHero() && !lugn) f(); }, ms)); };
    var tid = 0;
    if (fran === 'fore') { STEG.obs(); tid = 1800; }
    ORDNING.forEach(function (k) { vid(tid, STEG[k]); tid += HERO_TIDER[k]; });
    vid(tid, function () { heroVarv('live'); });
  }
  // Granskningen 2026-12-03, tionde varvet: på dator stod telefonen tom ("Inte live än") under
  // rubriken "När gåvan landar …". Heron börjar nu direkt med Top Like; 19:55-läget finns i kvällen.
  function heroBorja() { if (iHero() && !lugn) heroVarv('live'); }
  // På telefon har herotexten ingen egen ruta (landing-natt.css: rubrik, knapp och telefon står i
  // samma rutnät, David 2026-12-03), så där räknas heron som synlig så länge telefonen syns.
  var heroYta = hero && root.getComputedStyle(hero).display === 'contents' ? (doc.querySelector('.hero-mobil') || telefon) : hero;
  if (heroYta && root.IntersectionObserver) new root.IntersectionObserver(function (e) {
    var forr = iHero(); heroSyns = e[0].isIntersecting && e[0].intersectionRatio >= 0.34;
    if (iHero() && !forr) heroBorja();
  }, { threshold: [0, 0.35] }).observe(heroYta);
  // Tills demon är redo och svarat står telefonen i 19:55-läget, även vid reducerad rörelse.
  sattLive(false);
  // Stillbilden: telefonen är live med Top Like, som heron börjar i. Chatten och hjärtana lever.
  if (vantarPaTryck) {
    stillbildEl.src = stillbildEl.getAttribute(en() ? 'data-en' : 'data-sv');
    stillbildEl.hidden = false;
    if (spelaKnapp) spelaKnapp.hidden = false;
    sattLive(true); visaNamn('toplike'); sattTittare('toplike'); chattFor('toplike'); chattrad('@mira', t('likes'), true);
  }

  // Kvällens steg styr telefonen.
  //   Dator: stegen står under varandra och telefonen följer med bredvid. Ett steg spelas när det
  //   passerar mitten av skärmen.
  //   Telefon: telefonen står still och stegen ligger i en rad under den som man sveper mellan
  //   (landing-natt.css). Ett steg spelas när det står först i raden OCH kvällen har börjat, alltså
  //   när telefonen rullats upp mot skärmens överkant (se kollaKvall nedan) — annars hade
  //   19:55 tömt telefonen redan när sidan öppnades. Förut krävdes att halva stegraden syntes, så
  //   telefonen hann synas under rubriken med heron Lion medan 19:55 stod direkt under
  //   (granskningen 2026-12-03, femte varvet).
  var steg = doc.querySelectorAll('[data-steg]');
  var smal = root.matchMedia && root.matchMedia('(max-width: 900px)').matches;
  var spelat = null;
  function spela(x) {
    if (!x) return;
    steg.forEach(function (y) { y.classList.toggle('aktiv', y === x); });
    // Utan demo visar telefonen stillbilden; stegen spelas när någon tryckt igång den.
    if (vantarPaTryck) return;
    if (spelat === x) return;
    spelat = x;
    var f = STEG[x.getAttribute('data-steg')]; if (f) f();
  }
  var rad = doc.querySelector('[data-steg-rad]');
  if (root.IntersectionObserver && smal && rad) {
    var iRad = null;
    // Stegindikatorn över raden (fyra prickar) visar vilket steg som står i raden, och kortet som
    // sticker in från kanten visar bara sin tid (klassen i-raden, landing-natt.css) — förut lästes
    // det som klippt text, "20:" och "Fan L" (granskningen 2026-12-03, sjunde varvet).
    var prickar = doc.querySelectorAll('[data-steg-prickar] i');
    var visaPrick = function () {
      var n = Array.prototype.indexOf.call(steg, iRad || steg[0]);
      prickar.forEach(function (p, i) { p.classList.toggle('aktiv', i === n); });
      steg.forEach(function (x, i) { x.classList.toggle('i-raden', i === n); });
      // RADEN ÄR SÅ HÖG SOM STEGET SOM STÅR I DEN (elfte varvet). Raden var lika hög som det högsta
      // steget, så under ett kort steg stod ~70 px tomt. Höjden följer nu steget i raden.
      var h = (steg[n] || steg[0]).offsetHeight;
      if (h) rad.style.height = h + 'px';
    };
    // Bara bredden avgör vilket steg som står i raden: ett steg som är högre än raden (som följer
    // steget före) ska ändå räknas, så roten sträcks nedåt.
    var iRaden = new root.IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) iRad = e.target; });
      visaPrick();
      if (kvallMobil) spela(iRad);
    }, { root: rad, threshold: 0.6, rootMargin: '0px 0px 2000px 0px' });
    visaPrick();
    root.addEventListener('resize', visaPrick);
    steg.forEach(function (x) { iRaden.observe(x); });
    // KVÄLLEN BÖRJAR NÄR STEGRADEN SYNS (David 2026-12-03: telefonen står på första skärmen). Förut
    // började kvällen när rubriken "En kväll med VYRA" nått mitten; nu ligger den rubriken precis
    // ovanför telefonen, redan på första skärmen, så heron hade aldrig spelats. Heron spelar tills
    // telefonen rullats upp mot skärmens överkant, där stegraden står under den.
    // RADEN VILAR MEDAN HERON SPELAR (fjortonde varvet). Under telefonen stod "19:55 Innan du går
    // live" med första pricken tänd medan telefonen visade LIVE och Top Like. Raden och prickarna
    // syns först när kvällen tagit över telefonen; de behåller sin plats så att inget hoppar.
    var skarm = $('.hero-mobil') || telefon, vantar = false, prickRad = doc.querySelector('[data-steg-prickar]');
    var vila = function (pa) { rad.classList.toggle('vilar', pa); if (prickRad) prickRad.classList.toggle('vilar', pa); };
    var kollaKvall = function () {
      vantar = false;
      var t = skarm.getBoundingClientRect();
      var nu = t.top < root.innerHeight * 0.25 && t.bottom > root.innerHeight * 0.2;
      vila(!nu);
      if (nu === kvallMobil) return;
      var forr = iHero();
      kvallMobil = nu;
      if (kvallMobil) { spelat = null; spela(iRad || steg[0]); }
      else if (iHero() && !forr) heroBorja();
    };
    root.addEventListener('scroll', function () { if (!vantar) { vantar = true; root.requestAnimationFrame(kollaKvall); } }, { passive: true });
    root.addEventListener('resize', kollaKvall);
    kollaKvall();
    // Ett tryck på ett steg som sticker in från kanten rullar fram det.
    steg.forEach(function (x) { x.addEventListener('click', function () { startaDemo(); x.scrollIntoView({ behavior: lugn ? 'auto' : 'smooth', block: 'nearest', inline: 'start' }); }); });
  } else if (root.IntersectionObserver) {
    var obs = new root.IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { spelat = null; spela(e.target); } });
    }, { rootMargin: '-45% 0px -45% 0px' });
    steg.forEach(function (x) { obs.observe(x); });
  }

  // Bakgrundsljuset: starkt i heron, dämpat där man läser.
  var ljus = doc.querySelector('.ljus');
  if (ljus) {
    var dampa = function () { var t = Math.min(root.scrollY / root.innerHeight, 1); ljus.style.opacity = (1 - t * 0.72).toFixed(3); };
    root.addEventListener('scroll', dampa, { passive: true }); dampa();
  }
})(window);
