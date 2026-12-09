// vyra-sprak-en.js — engelsk ordlista för vyra-sprak.js. Nyckeln är den svenska texten exakt som den
// står på sidan (blanktecken hopslagna), värdet är den engelska. Text som inte står här lämnas på
// svenska. `monster` tar texter med ett värde i (tider, antal).
//
// Steg 1 (2026-10-21): de publika sidorna — index.html, landing-login.js, landing-hamta.js,
// privacy.html, terms.html, status.html och status-client.js — och de serverfel inloggningen visar.
// Namn som ska stå kvar på engelska i båda språken (Top Gifters, Gift Alerts, Action & Event,
// Sound Alerts, TTS Chat …) står inte i ordlistan alls.
(function () {
  'use strict';
  if (typeof window === 'undefined') return;
  const text = {
    // ---- index.html: huvud och hjälte -----------------------------------------------------------
    // Den nya startsidan 2026-12-01: telefonen, kvällen och avslutningen.
    'När gåvan landar': 'When the gift lands',
    'ser hela LIVE:n det': 'your whole LIVE sees it',
    'VYRA lägger gåvoeffekter, topplistor och mål ovanpå din LIVE Streaming. Du väljer design i webbläsaren, lägger en länk i OBS, och sedan händer det av sig självt.':
      'VYRA puts gift effects, leaderboards and goals on top of your LIVE Streaming. You pick a design in the browser, add one link in OBS, and from then on it runs by itself.',
    'Se vad som händer under en kväll': 'See what happens during an evening',
    // Startsidan 2026-12-02 (förslaget "start-l"): menyn överst, gaming overlay och Action & Event-kedjan.
    'Startsidan': 'Home page',
    'Avsnitt': 'Sections',
    'Widgetar': 'Widgets',
    'Pris': 'Pricing',
    // Menyknappen i sidhuvudet på telefon (2026-12-03).
    'Meny': 'Menu',
    'Stäng menyn': 'Close menu',
    'Ett tema byter stil på hela skärmen': 'One theme restyles the whole screen',
    'Möt avataren': 'Meet the avatar',
    'Hon hälsar, dansar och skuggboxas. Välj ett klipp nedan så spelas det i rutan.': 'She waves, dances and shadowboxes. Pick a clip below and it plays in the frame.',
    'Ljudet är avstängt. Slå på det i videon.': 'Sound is off. Turn it on in the video.',
    'Dans 3 + magdans': 'Dance 3 + belly dance',
    'Dans 1': 'Dance 1',
    'Dans 2': 'Dance 2',
    'Dans 3': 'Dance 3',
    'Magdans': 'Belly dance',
    'Hälsning': 'Greeting',
    'Skuggboxning': 'Shadowboxing',
    'Välj ett tema så får du allt på en gång: kameraram överst, spelet under och dina widgetar i samma stil. Varje del är ändå en egen widget som du kan flytta eller gömma.':
      'Pick a theme and you get everything at once: a camera frame on top, the game below and your widgets in the same style. Each part is still its own widget that you can move or hide.',
    'Teman': 'Themes',
    'Storstad': 'Big City',
    'Pixelvärld': 'Pixel World',
    'Militär': 'Military',
    'Temanas namn är VYRA:s egna; VYRA har ingen koppling till spelen de är inspirerade av.':
      'The theme names are VYRA’s own; VYRA has no connection to the games that inspired them.',
    'När någon skickar': 'When someone sends',
    'Uppläsning': 'Read-aloud',
    'Ljud': 'Sound',
    'Byt scen i OBS': 'Switch scene in OBS',
    'Kör Action': 'Run Action',
    'Byt OBS-scen': 'Switch OBS scene',
    // Hårt bindestreck (U+2011) på startsidan: etiketten avstavades "OBS- / scen" på telefon.
    'Byt OBS‑scen': 'Switch OBS scene',
    'Läs upp': 'Read aloud',
    'Spela ljud': 'Play sound',
    'Visa widget': 'Show widget',
    'Låtönskning': 'Song request',
    // Riktiga skärmdumpar ur studion (2026-12-03): gaming-bilden, Action & Event och slutet.
    'i studion. Kameran och spelet fyller de tomma fälten i OBS.': 'in the studio. Your camera and your game fill the empty fields in OBS.',
    'Temat Battle Royale i VYRA:s studio': 'The Battle Royale theme in the VYRA studio',
    'En Galaxy startar tre saker': 'One Galaxy starts three things',
    'I Action & Event skapar du först en Action, det som ska hända, och kopplar sedan ett Event till den. Här är gåvan Galaxy kopplad till tre saker: Gift Fireworks, en röst som läser upp ett tack och ett ljud ur ditt eget bibliotek.':
      'In Action & Event you first create an Action, what should happen, and then connect an Event to it. Here the Galaxy gift is connected to three things: Gift Fireworks, a voice that reads out a thank-you and a sound from your own library.',
    'Action & Event i studion: actionen Galaxy och eventet Gåva: Galaxy som startar den':
      'Action & Event in the studio: the Galaxy action and the Gift: Galaxy event that starts it',
    'I studion: det här händer när någon skickar en Galaxy.': 'In the studio: this is what happens when someone sends a Galaxy.',
    'Det behöver inte vara en gåva': 'It does not have to be a gift',
    'Ett Event kan också vara en ny följare, likes, ett kommando i chatten eller en tangent på din Stream Deck. Pluginet för Stream Deck följer med VYRA Desktop för Windows.':
      'An Event can also be a new follower, likes, a command in the chat or a key on your Stream Deck. The Stream Deck plugin comes with VYRA Desktop for Windows.',
    'Valen för vad som startar ett Event, bland dem en specifik gåva och en manuell knapp på Stream Deck':
      'The choices for what starts an Event, among them a specific gift and a manual Stream Deck key',
    'Det här ser du när kontot är skapat': 'This is what you see once the account is created',
    'Efter registreringen öppnas studion på översikten. Där står det som återstår före din första LIVE: anslut TikTok-kontot, välj widgetar och lägg overlay-länken i OBS. Samtidigt kommer ett mejl med en länk som verifierar din e-post.':
      'After signing up, the studio opens on the overview. It lists what is left before your first LIVE: connect your TikTok account, pick widgets and add the overlay link in OBS. At the same time you get an email with a link that verifies your email address.',
    'Studion, overlayn och Action & Event körs i webbläsaren. VYRA Desktop för Windows är ett tillval.':
      'The studio, the overlay and Action & Event run in the browser. VYRA Desktop for Windows is optional.',
    'Översikten i VYRA:s studio för ett nytt konto': 'The overview in the VYRA studio for a new account',
    'VYRA är ett oberoende verktyg och är inte sponsrat, godkänt eller drivet av TikTok. Frågor besvaras på svenska via':
      'VYRA is an independent tool and is not sponsored, endorsed or run by TikTok. Questions are answered in Swedish at',
    'En kväll med VYRA': 'An evening with VYRA',
    'VYRA Desktop för Windows behövs bara för OBS-scenstyrning, Stream Deck och automatisk backup.':
      'VYRA Desktop for Windows is only needed for OBS scene control, Stream Deck and automatic backup.',
    'Innan du går live: en länk i OBS': 'Before you go live: one link in OBS',
    'Välj widgetar i studion, kopiera overlay-länken och lägg den som Browser Source i OBS eller Streamlabs. Bakgrunden är genomskinlig, så bara effekterna syns.':
      'Pick widgets in the studio, copy the overlay link and add it as a Browser Source in OBS or Streamlabs. The background is transparent, so only the effects show.',
    // Kvällens steg, en widget i taget (David 2026-12-02 och 2026-12-03).
    '@mira leder Top Like': '@mira leads Top Like',
    'Varje like räknas på den som tryckte, och när någon går förbi byter raderna plats. Profilramen snurrar, och i studion väljer du bland 21 ramar.':
      'Every like counts for the person who tapped, and when someone passes, the rows swap places. The profile frame spins, and in the studio you pick from 21 frames.',
    '@sara skickar en Lion': '@sara sends a Lion',
    'Top Gift tänds med Lion-gåvan. Kortet visar gåvan med namnet på den som skickade den, och vänder sedan till hennes profilbild.':
      'Top Gift lights up with the Lion gift. The card shows the gift with the name of the sender, then turns to her profile picture.',
    '@leo skickar Rose 18 gånger i rad': '@leo sends Rose 18 times in a row',
    'Top Streak visar den som skickar flest gåvor i rad, med gåvan bredvid. Siffran räknar upp så länge streaken håller.':
      'Top Streak shows who sends the most gifts in a row, with the gift next to them. The number counts up as long as the streak lasts.',
    'Matchen börjar med battle-paketet': 'The battle starts with the battle pack',
    'Ett battle-paket är en uppsättning effekter som spelas av sig själva under matchen: Tap Tap när den börjar, X2 eller X3 vid en boost och Snipe när 30 sekunder återstår. Här spelar Pink Princess sitt Tap Tap.':
      'A battle pack is a set of effects that play by themselves during the battle: Tap Tap when it starts, X2 or X3 on a boost and Snipe when 30 seconds remain. Here Pink Princess plays its Tap Tap.',
    'Matchen tar slut och @leo blir MVP': 'The battle ends and @leo becomes MVP',
    'VYRA räknar gåvorna under matchen. När den är slut tänds Battle MVP för den som gav mest.':
      'VYRA counts the gifts during the battle. When it ends, Battle MVP lights up for whoever gave the most.',
    '@noah når nivå 50 i fanklubben': '@noah reaches level 50 in the fan club',
    'Fan Level 50 ger den som nått nivå 50 ett eget kort med profilbilden och namnet. Har fler nått dit visas korten ett i taget.':
      'Fan Level 50 gives whoever reaches level 50 a card of their own with their profile picture and name. If more have reached it, the cards are shown one at a time.',
    '@leo går upp en gåvonivå': '@leo goes up a gifter level',
    'Gifter Level Up visar namnet och den nya nivån när en gåva lyfter någon till nästa nivå. Nivån kommer från TikTok.':
      'Gifter Level Up shows the name and the new level when a gift lifts someone to the next level. The level comes from TikTok.',
    '@mira går upp en nivå i fanklubben': '@mira goes up a level in the fan club',
    'Fan Level Up firar nivån i fanklubben med profilbilden, namnet och den nya nivån.': 'Fan Level Up celebrates the fan club level with the profile picture, the name and the new level.',
    '@elin blir din Beskyddare':
      '@elin becomes your Guardian',
    'Guardian-emblemet öppnar sig mitt i bild med namnet på din Beskyddare. Det spelar en gång och försvinner sedan.':
      'The Guardian emblem opens in the middle of the screen with the name of your Guardian. It plays once and then disappears.',
    'Kvällen spelas upp i telefonen, en widget i taget. Widgetarna är VYRA:s riktiga. Tittarna, chatten och gåvorna är exempel.':
      'The evening plays out in the phone, one widget at a time. The widgets are the real VYRA ones. The viewers, the chat and the gifts are examples.',
    'Se widgetarna i arbete': 'See the widgets at work',
    'Exempel: en LIVE Streaming med VYRA:s widgetar': 'Example: a LIVE Streaming with VYRA widgets',
    'VYRA:s widgetar i demoläge': 'VYRA widgets in demo mode',
    'LIVE nu': 'LIVE now',
    'Säg något …': 'Say something …',
    'Prova själv': 'Try it yourself',
    'Prova själv:': 'Try it yourself:',
    'Tre dagar gratis. Sedan 15 USD i månaden.': 'Three days free. Then 15 USD a month.',

    'Nej. VYRA är ett oberoende verktyg och är inte sponsrat, godkänt eller drivet av TikTok. Frågor besvaras på svenska via':
      'No. VYRA is an independent tool and is not sponsored, endorsed or run by TikTok. Questions are answered in Swedish at',
    'VYRA — TikTok LIVE, under kontroll': 'VYRA — TikTok LIVE, under control',
    'BYGGD FÖR TIKTOK LIVE': 'BUILT FOR TIKTOK LIVE',
    'som får din': 'that make your',
    'att sticka ut': 'stand out',
    'Top Gifters, Gift Alerts & Leaderboards. Ingen kodning — funkar direkt med OBS, Streamlabs och TikTok Live Studio.':
      'Top Gifters, Gift Alerts & Leaderboards. No coding — works right away with OBS, Streamlabs and TikTok Live Studio.',
    'Top Gifters, Gift Alerts och topplistor för din TikTok Live — direkt i OBS, Streamlabs och TikTok Live Studio. Ingen kodning. 3 dagar gratis, därefter 15 USD/månad.':
      'Top Gifters, Gift Alerts and leaderboards for your TikTok Live — right in OBS, Streamlabs and TikTok Live Studio. No coding. 3 days free, then 15 USD/month.',
    'VYRA — overlays som får din TikTok Live att sticka ut': 'VYRA — overlays that make your TikTok Live stand out',
    'Top Gifters, Gift Alerts och topplistor — direkt i OBS, Streamlabs och TikTok Live Studio. Ingen kodning.':
      'Top Gifters, Gift Alerts and leaderboards — right in OBS, Streamlabs and TikTok Live Studio. No coding.',
    'VYRA — overlays för TikTok Live': 'VYRA — overlays for TikTok Live',

    // ---- startsidan 2026-11-22 (Webbdesignern) ------------------------------------------------
    'VYRA — overlays som gör din LIVE till en show': 'VYRA — overlays that turn your LIVE into a show',
    'VYRA — overlays för LIVE Streaming': 'VYRA — overlays for LIVE Streaming',
    'Gåvoeffekter, topplistor och mål för din LIVE Streaming — direkt i OBS, Streamlabs och TikTok LIVE Studio. Ingen kodning. 3 dagar gratis, därefter 15 USD/månad.':
      'Gift effects, leaderboards and goals for your LIVE Streaming — right in OBS, Streamlabs and TikTok LIVE Studio. No coding. 3 days free, then 15 USD/month.',
    'Gåvoeffekter, topplistor och mål för din LIVE Streaming — direkt i OBS, Streamlabs och TikTok LIVE Studio. Ingen kodning.':
      'Gift effects, leaderboards and goals for your LIVE Streaming — right in OBS, Streamlabs and TikTok LIVE Studio. No coding.',
    'OVERLAYS FÖR LIVE STREAMING': 'OVERLAYS FOR LIVE STREAMING',
    'Overlays för LIVE Streaming': 'Overlays for LIVE Streaming',
    'EXEMPEL': 'EXAMPLE',
    'Gör din LIVE till en': 'Turn your LIVE into a',
    'Gåvoeffekter, topplistor och mål som syns ovanpå din LIVE när tittarna skickar gåvor. Välj en design, anpassa den och lägg in länken i OBS. Klart på några minuter, ingen kodning.':
      'Gift effects, leaderboards and goals that appear on top of your LIVE when viewers send gifts. Pick a design, customize it and add the link in OBS. Done in minutes, no coding.',
    'Testa 3 dagar gratis →': 'Try 3 days free →',
    'Testa 3 dagar gratis': 'Try 3 days free',
    'Se effekterna': 'See the effects',
    '15 USD/mån efter 3 dagar gratis': '15 USD/month after 3 free days',
    'automatisk förnyelse': 'renews automatically',
    'Funkar med OBS, Streamlabs och TikTok LIVE Studio': 'Works with OBS, Streamlabs and TikTok LIVE Studio',
    'Funkar med OBS, Streamlabs och TikTok LIVE Studio.': 'Works with OBS, Streamlabs and TikTok LIVE Studio.',
    'Varje gåva spelar sin egen video': 'Every gift plays its own video',
    'Tittaren firas med guldhjärta': 'The viewer is celebrated with a golden heart',
    'Gift Campaign: varje gåva spelar sin egen video': 'Gift Campaign: every gift plays its own video',
    'Fan Level Up: tittaren firas med guldhjärta': 'Fan Level Up: the viewer is celebrated with a golden heart',
    'Stäng': 'Close',
    'VYRA i korthet': 'VYRA at a glance',
    'widgetdesigner': 'widget designs',
    'VYRA-röster till TTS Chat, även svenska': 'VYRA voices for TTS Chat, including Swedish',
    '3 steg': '3 steps',
    'från widget till OBS': 'from widget to OBS',
    'Svensk': 'Swedish',
    'support på support@vyralive.app': 'support at support@vyralive.app',
    'Vanliga frågor': 'FAQ',
    'Vad är en overlay?': 'What is an overlay?',
    'Grafik som ligger ovanpå din stream: en gåvoeffekt när någon skickar en gåva, en topplista över dina gifters eller en mätare för kvällens mål. VYRA ger dig en länk som du lägger in i OBS eller Streamlabs, och sedan uppdateras allt av sig självt under din LIVE.':
      'Graphics on top of your stream: a gift effect when someone sends a gift, a leaderboard of your gifters or a meter for tonight\'s goal. VYRA gives you a link that you add in OBS or Streamlabs, and everything updates by itself during your LIVE.',
    'När börjar de 3 gratisdagarna?': 'When do the 3 free days start?',
    'När du startar provperioden i appen och godkänner abonnemanget hos PayPal, inte när du skapar kontot. E-posten behöver vara verifierad först.':
      'When you start the trial in the app and approve the subscription with PayPal, not when you create your account. Your email needs to be verified first.',
    'Vad händer när provperioden slutar?': 'What happens when the trial ends?',
    'Säger du upp innan dras ingenting. Annars fortsätter VYRA Premium för 15 USD per månad. Du kan säga upp när som helst, direkt i VYRA eller under Automatiska betalningar i PayPal, och åtkomsten finns kvar periodens slut. Dina overlays och inställningar sparas.':
      'If you cancel before, nothing is charged. Otherwise VYRA Premium continues for 15 USD per month. You can cancel any time, right in VYRA or under Automatic payments in PayPal, and you keep access until the end of the period. Your overlays and settings are saved.',
    'Hur betalar jag?': 'How do I pay?',
    'Via PayPal, med PayPal-saldo eller kort. Priset debiteras i USD, och skatter och valutaväxling kan tillkomma.':
      'Through PayPal, with PayPal balance or card. The price is charged in USD, and taxes and currency conversion may apply.',
    'Behöver jag installera något?': 'Do I need to install anything?',
    'Nej, allt sker i webbläsaren. Windows-appen VYRA Desktop behövs bara om du vill styra OBS-scener, använda Stream Deck utan parkopplingskod eller ha automatisk backup.':
      'No, everything happens in the browser. The Windows app VYRA Desktop is only needed if you want to control OBS scenes, use Stream Deck without a pairing code or have automatic backup.',
    'Varför ansluter inte mitt konto?': 'Why won\'t my account connect?',
    'Du måste vara live när du ansluter. Klicka på knappen uppe till höger i VYRA och skriv ditt användarnamn. Kontrollera också att din e-post är verifierad.':
      'You have to be live when you connect. Click the button in the top right corner of VYRA and enter your username. Also check that your email is verified.',
    'Är VYRA en del av TikTok?': 'Is VYRA part of TikTok?',
    'Nej. VYRA är ett oberoende verktyg och är inte sponsrat, godkänt eller drivet av TikTok.':
      'No. VYRA is an independent tool and is not sponsored, endorsed or operated by TikTok.',
    'Fler frågor? Skriv till': 'More questions? Write to',
    'Ladda ner VYRA Desktop för Windows': 'Download VYRA Desktop for Windows',
    'Redo att göra din LIVE till en show?': 'Ready to turn your LIVE into a show?',
    '3 dagar gratis, därefter 15 USD/månad. Säg upp innan så dras inget. Funkar med OBS, Streamlabs och TikTok LIVE Studio.':
      '3 days free, then 15 USD/month. Cancel before and nothing is charged. Works with OBS, Streamlabs and TikTok LIVE Studio.',

    // ---- inloggningskortet (index.html + landing-login.js) --------------------------------------
    'Logga in eller skapa konto': 'Log in or create an account',
    'Logga in': 'Log in',
    'Skapa konto': 'Create account',
    'Visningsnamn': 'Display name',
    'E-post': 'Email',
    'Lösenord': 'Password',
    'Visa': 'Show',
    'Dölj': 'Hide',
    'Visa lösenord': 'Show password',
    'Minst 12 tecken.': 'At least 12 characters.',
    'Håll mig inloggad': 'Keep me logged in',
    'Glömt lösenord?': 'Forgot password?',
    'Använd inte på en delad dator.': "Don't use on a shared computer.",
    'Efter registreringen skickar vi ett mejl.': "After you sign up we'll send you an email.",
    'Verifiera din e-post': 'Verify your email',
    'med länken i det innan du ansluter ditt TikTok-konto.': 'with the link in it before you connect your TikTok account.',
    'Genom att välja Skapa konto godkänner du': 'By choosing Create account you accept the',
    'användarvillkoren': 'terms of use',
    'och bekräftar att du har läst': 'and confirm that you have read the',
    'integritetspolicyn': 'privacy policy',
    'Tvåstegsverifiering — ange den sexsiffriga koden från din autentiseringsapp.': 'Two-step verification — enter the six-digit code from your authenticator app.',
    'Säkerhetskod': 'Security code',
    'Bekräfta': 'Confirm',
    'Använd en återställningskod': 'Use a recovery code',
    'Återställningskod': 'Recovery code',
    'Ange en av återställningskoderna du sparade när tvåstegsverifieringen slogs på. Varje kod fungerar en gång.':
      'Enter one of the recovery codes you saved when two-step verification was turned on. Each code works once.',
    'Använd koden från appen': 'Use the code from the app',
    'Avbryt och byt konto': 'Cancel and switch account',
    'Har du förlorat både autentiseringsappen och dina återställningskoder?': 'Lost both your authenticator app and your recovery codes?',
    'Kontakta supporten': 'Contact support',
    'från kontots e-postadress.': "from the account's email address.",
    'Skriv din e-postadress. Om kontot finns skickar vi en säker engångslänk för att välja ett nytt lösenord.':
      "Enter your email address. If the account exists, we'll send a secure one-time link to choose a new password.",
    'Skicka länk': 'Send link',
    '← Tillbaka till inloggningen': '← Back to log in',
    'Om kontot finns är länken på väg — kolla din inkorg. Länken kan bara användas en gång.':
      'If the account exists, the link is on its way — check your inbox. The link can only be used once.',
    'Säker inloggning · lösenordet sparas aldrig i webbläsaren': 'Secure login · your password is never stored in the browser',
    'Välkommen in': 'Welcome in',
    'Öppna Studio': 'Open Studio',
    'För många försök. Vänta en stund och försök igen.': 'Too many attempts. Wait a moment and try again.',
    'Servern svarade inte. Försök igen om en stund.': "The server didn't respond. Try again in a moment.",
    'Det gick inte just nu. Försök igen om en stund.': "That didn't work right now. Try again in a moment.",
    'Serverfel': 'Server error',
    // Serverns egna meddelanden som inloggningskortet visar ordagrant.
    'Fel e-post eller lösenord': 'Wrong email or password',
    'Kontot är tillfälligt spärrat efter flera försök. Försök igen senare.': 'The account is temporarily locked after several attempts. Try again later.',
    'Visningsnamn saknas': 'Display name is missing',
    'Kontot finns redan': 'The account already exists',
    'Lösenordet måste vara 12–128 tecken': 'The password must be 12–128 characters',
    'Ogiltig e-postadress': 'Invalid email address',
    'Fel kod': 'Wrong code',
    'Fel säkerhetskod': 'Wrong security code',
    'För många försök — vänta en stund': 'Too many attempts — wait a moment',
    'För många försök': 'Too many attempts',
    'Inte inloggad': 'Not logged in',

    // ---- pris och provperiod ----------------------------------------------------------------------
    '3 dagar gratis att använda': '3 days free to use',
    '/månad': '/month',
    '3 dagar gratis provperiod, därefter 15 USD/månad med automatisk förnyelse.': '3-day free trial, then 15 USD/month with automatic renewal.',
    '3 dagar gratis': '3 days free',
    'Så funkar det': 'How it works',
    'Om provperioden': 'About the trial',
    'Skapa konto — 3 dagar gratis →': 'Create account — 3 days free →',
    'Skapa konto — 3 dagar gratis': 'Create account — 3 days free',
    'Redo att få din LIVE att sticka ut?': 'Ready to make your LIVE stand out?',
    // ---- "Över 150 widgetdesigner" (2026-11-09): familjenamnen på engelska står kvar, svenska översätts
    'Över 150 widgetdesigner för din LIVE': 'Over 150 widget designs for your LIVE',
    'Varje familj finns i flera designer, och allt styrs från samma studio. Designerna ser du när du har skapat ett konto.':
      'Every family comes in several designs, all controlled from the same studio. You see the designs once you have created an account.',
    'Gåvor': 'Gifts',
    'Topplistor': 'Leaderboards',
    'Mål & mätare': 'Goals & meters',
    'Fans & nivåer': 'Fans & levels',
    'Chatt & spel': 'Chat & games',
    'Top Gifters-podium': 'Top Gifters podium',
    'Follower-, Like- och Diamond-mål': 'Follower, Like and Diamond goals',
    'Energimätare': 'Energy meter',
    'Battle-firanden': 'Battle celebrations',
    'Chattavatar': 'Chat avatar',
    'Ordjakten': 'Word hunt',
    'Låtönskningar': 'Song requests',
    'Skattkista': 'Treasure chest',
    '3 dagar gratis, därefter 15 USD/månad. Ingen kodning — funkar direkt med OBS, Streamlabs och TikTok Live Studio.':
      '3 days free, then 15 USD/month. No coding — works right away with OBS, Streamlabs and TikTok Live Studio.',
    'Ladda ner appen': 'Download the app',
    'Ladda ner · Microsoft Store': 'Download · Microsoft Store',

    // ---- studiobilden i hjälten (en målad förhandsvisning) ----------------------------------------
    '1 284 tittare': '1,284 viewers',
    'Förhandsvisa': 'Preview',
    'Publicera': 'Publish',
    'Automationer': 'Automations',
    'Testläge': 'Test mode',
    'Mål': 'Goal',
    'Likes & följare': 'Likes & followers',
    'Gåvor & events': 'Gifts & events',
    'Topplista': 'Leaderboard',
    'Live ranking': 'Live ranking',
    'Chatt': 'Chat',
    'Meddelanden': 'Messages',
    'skickade Galaxy': 'sent Galaxy',
    'KVÄLLENS MÅL': "TONIGHT'S GOAL",
    'Vilken grym stream! 🔥': 'What a great stream! 🔥',
    'Nu kör vi!': "Let's go!",
    'INSTÄLLNINGAR': 'SETTINGS',
    'Stil': 'Style',
    'Varaktighet': 'Duration',
    'Visa avatar': 'Show avatar',
    '▶ Testa alert': '▶ Test alert',
    'Inställningar': 'Settings',
    'Profil': 'Profile',

    // ---- nytt i VYRA: Fan Level Up (landing-fanlevel.css) ---------------------------------------------
    'NYTT I VYRA': 'NEW IN VYRA',
    'Fan Level Up med guldhjärta': 'Fan Level Up with a golden heart',
    'Sex nya designer firar tittaren som går upp i fan club-nivå i din LIVE — med profilbild, namn och den nya nivån. Guldhjärtat landar vid siffran.':
      'Six new designs celebrate the viewer who levels up in your fan club during your LIVE — with profile picture, name and the new level. The golden heart lands next to the number.',
    'Profilen stiger fram ur portalen, och hjärtat landar vid nivåsiffran.': 'The profile rises out of the portal, and the heart lands next to the level number.',
    'Ett stort hjärta löses upp i ljus och lämnar plats åt profilen.': 'A big heart dissolves into light and makes room for the profile.',
    'Hjärtats gåva': "Heart's Gift",
    'Hjärtat bär fram personen och lägger sig vid den nya nivån.': 'The heart presents the person and settles next to the new level.',
    'Strålkastare på en guldscen, med konfetti när nivån kommer.': 'Spotlights on a golden stage, with confetti when the level arrives.',
    'Hjärtat flyger in i ett svep och lyfter nivån utan att stanna.': 'The heart flies in in one sweep and lifts the level without stopping.',
    'Först en ljusshow med hjärtat, sedan ramen och sist personen.': 'First a light show with the heart, then the frame, and finally the person.',
    'Inspelat i VYRA:s overlay. Visas automatiskt när TikTok rapporterar en ny fan club-nivå. Inget ljud.':
      "Recorded in VYRA's overlay. Shown automatically when TikTok reports a new fan club level. No sound.",

    // ---- nytt i VYRA: Gift Campaign (samma ram, landing-fanlevel.css) ------------------------------
    'Gift Campaign där varje gåva spelar sin egen video': 'Gift Campaign where every gift plays its own video',
    'Tre nya designer för din gåvokampanj. Gåvan i fokus spelar sin egen TikTok-animation hela vägen ut, och räknaren följer just den gåvan. Gåvor utan animation visar sin bild.':
      'Three new designs for your gift campaign. The gift in focus plays its own TikTok animation all the way through, and the counter follows that exact gift. Gifts without an animation show their picture.',
    'En gåva i taget i stort format, med kampanjens alla gåvor i en rad under.': "One gift at a time in a large format, with all the campaign's gifts in a row below.",
    'Gåvorna i en lista som glider uppåt. Den i mitten spelar sin video.': 'The gifts in a list that slides upward. The one in the middle plays its video.',
    'Gåvoflöde': 'Gift Flow',
    'Gåvorna glider förbi i en rad, och den i mitten spelar sin video.': 'The gifts glide past in a row, and the one in the middle plays its video.',
    'Inspelat i OBS med VYRA:s overlay och riktiga gåvohändelser. Alla tre finns liggande och stående. Inget ljud.':
      "Recorded in OBS with VYRA's overlay and real gift events. All three come in landscape and portrait. No sound.",

    // ---- så funkar det ----------------------------------------------------------------------------
    'Från widget till OBS i tre steg': 'From widget to OBS in three steps',
    'Ingen kodning och inget att installera för att komma igång — allt sker i webbläsaren.': 'No coding and nothing to install to get started — everything happens in the browser.',
    'Välj widget': 'Pick a widget',
    'Plocka mål, gift alerts, topplistor och effekter ur katalogen under': 'Pick goals, gift alerts, leaderboards and effects from the catalog under',
    'Anpassa': 'Customize',
    'Ändra text, färger och placering, och bestäm i': 'Change text, colors and placement, and decide in',
    'vad som ska hända när någon skickar en gåva.': 'what should happen when someone sends a gift.',
    'Lägg i OBS': 'Add to OBS',
    'Kopiera overlay-länken och lägg den som': 'Copy the overlay link and add it as a',
    'i OBS eller Streamlabs. Det du ändrar i VYRA syns där direkt.': 'in OBS or Streamlabs. What you change in VYRA shows up there right away.',
    '(Windows 10/11) behövs bara för OBS-scenstyrning, Stream Deck utan parkopplingskod och automatisk backup med versionshistorik.':
      '(Windows 10/11) is only needed for OBS scene control, Stream Deck without a pairing code and automatic backup with version history.',

    // ---- provperioden -----------------------------------------------------------------------------
    'Så fungerar provperioden': 'How the trial works',
    'De 3 gratisdagarna börjar när du startar provperioden i appen och godkänner abonnemanget hos PayPal — inte när du skapar kontot. E-posten behöver vara verifierad först.':
      'The 3 free days start when you start the trial in the app and approve the subscription with PayPal — not when you create the account. Your email needs to be verified first.',
    'De 3 gratisdagarna börjar när du startar provperioden i appen och godkänner abonnemanget hos PayPal — inte när du skapar kontot. E‑posten behöver vara verifierad först.':
      'The 3 free days start when you start the trial in the app and approve the subscription with PayPal — not when you create the account. Your email needs to be verified first.',
    'Du betalar via PayPal, med PayPal-saldo eller kort.': 'You pay through PayPal, with your PayPal balance or a card.',
    'Säger du upp innan provperioden slutar dras ingenting. Annars förnyas Premium automatiskt för 15 USD per månad. Du kan säga upp när som helst, direkt i VYRA.':
      'If you cancel before the trial ends, nothing is charged. Otherwise Premium renews automatically for 15 USD per month. You can cancel at any time, right in VYRA.',
    'Priset debiteras i USD. Skatter och eventuell valutaväxling kan tillkomma.': 'The price is charged in USD. Taxes and any currency conversion may apply.',
    'Läs villkoren': 'Read the terms',
    'FUNGERAR MED VERKTYGEN DU REDAN ANVÄNDER': 'WORKS WITH THE TOOLS YOU ALREADY USE',

    // ---- agencyportalen ---------------------------------------------------------------------------
    'AGENCYPORTAL': 'AGENCY PORTAL',
    'Agency-directory, publicering och land i samma mörka vy.': 'Agency directory, publishing and country in one dark view.',
    'Byggd för teams som vill se vilka agencies som är öppna, vilket land som stöds och när det är dags att ansöka eller publicera. Mindre widget-känsla, mer riktig agency-yta.':
      "Built for teams who want to see which agencies are open, which country is supported and when it's time to apply or publish. Less widget feel, more of a real agency space.",
    '24 agencies online': '24 agencies online',
    '7 öppna platser': '7 open spots',
    'Hitta rätt agency innan du går live.': 'Find the right agency before you go live.',
    'Filtrera per region, se status direkt och välj om du vill publicera från din nuvarande agency eller skicka en ny ansökan till ett öppet team.':
      'Filter by region, see status at a glance and choose whether to publish from your current agency or send a new application to an open team.',
    'Sverige': 'Sweden',
    'Tyskland': 'Germany',
    'Storbritannien': 'United Kingdom',
    'Danmark': 'Denmark',
    'Frankrike': 'France',
    'Verifierad publicering': 'Verified publishing',
    'Öppen för creators': 'Open to creators',
    'Snabb publicering': 'Fast publishing',
    'Land: Sverige': 'Country: Sweden',
    '22 matchningar': '22 matches',
    'ANSÖKAN': 'APPLICATION',
    'Redo att byta agency?': 'Ready to switch agency?',
    'Se vilka team som tar emot creators just nu och skicka ansökan med rätt marknad, kontaktperson och publiceringsyta.':
      'See which teams are taking creators right now and apply with the right market, contact person and publishing space.',
    'Ansök nu': 'Apply now',
    'ÖPPNA AGENCIES': 'OPEN AGENCIES',
    '324 creators · 46 127 live-pass': '324 creators · 46,127 live passes',

    // ---- sidfot -----------------------------------------------------------------------------------
    'Integritet & cookies': 'Privacy & cookies',
    'Användarvillkor': 'Terms of use',
    'Driftstatus': 'System status',
    'Anslut Spotify': 'Connect Spotify',
    '© 2026 VYRA. Inte anslutet till TikTok.': '© 2026 VYRA. Not affiliated with TikTok.',
    'Språk': 'Language',

    // ---- privacy.html -----------------------------------------------------------------------------
    'Integritet och cookies · VYRA': 'Privacy and cookies · VYRA',
    'Gäller från 23 juli 2026': 'Effective from 23 July 2026',
    'Integritet och cookies': 'Privacy and cookies',
    'VYRA samlar bara in uppgifter som behövs för att leverera, skydda och förbättra tjänsten. Vi säljer inte personuppgifter.':
      'VYRA only collects the information needed to deliver, protect and improve the service. We do not sell personal data.',
    'Personuppgiftsansvarig:': 'Data controller:',
    'VYRA. Frågor och rättighetsbegäranden skickas till': 'VYRA. Questions and requests about your rights are sent to',
    'och besvaras av den som ansvarar för tjänsten.': 'and are answered by the person responsible for the service.',
    'Uppgifter vi behandlar': 'Information we process',
    'Ändamål och rättslig grund': 'Purpose and legal basis',
    'Leverantörer': 'Providers',
    'Dina rättigheter': 'Your rights',
    'Konto: e-postadress, visningsnamn, verifieringsstatus och säkerhetsinställningar.': 'Account: email address, display name, verification status and security settings.',
    'Tjänsteinnehåll: overlays, widgetinställningar, uppladdade mediafiler och workspace-medlemskap.': 'Service content: overlays, widget settings, uploaded media files and workspace memberships.',
    'LIVE-data: event som behövs för valda widgets och automationer. VYRA ska inte använda sådan data för fristående profilering.':
      'LIVE data: events needed for the widgets and automations you choose. VYRA shall not use such data for standalone profiling.',
    'Betalning: abonnemangsstatus, period och PayPal-abonnemangsreferens. Fullständiga kortuppgifter lagras inte av VYRA.':
      'Payment: subscription status, period and PayPal subscription reference. Full card details are not stored by VYRA.',
    'Säkerhet: sessionshistorik, förenklat enhetsnamn, hashad nätverksidentifierare och säkerhetshändelser.':
      'Security: session history, simplified device name, hashed network identifier and security events.',
    'Kontodata, innehåll och betalningsstatus behandlas för att fullgöra avtalet. Säkerhetsloggar, bedrägeriskydd och teknisk drift behandlas utifrån VYRAs berättigade intresse av en säker och stabil tjänst. Lagstadgade bokföringsuppgifter kan sparas för att uppfylla rättsliga skyldigheter.':
      "Account data, content and payment status are processed to perform the contract. Security logs, fraud protection and technical operations are processed on the basis of VYRA's legitimate interest in a secure and stable service. Statutory accounting records may be kept to meet legal obligations.",
    'Leverantörer och överföringar': 'Providers and transfers',
    'VYRA använder PayPal för betalning, en e-postleverantör för service- och säkerhetsmejl samt drift-, databas- och objektlagringsleverantörer. De får bara behandla uppgifter enligt VYRAs instruktioner. TikTok-data hämtas när användaren ansluter en LIVE och omfattas även av TikToks villkor. Lämpliga skyddsåtgärder ska användas vid överföring utanför EU/EES.':
      "VYRA uses PayPal for payment, an email provider for service and security emails, and hosting, database and object storage providers. They may only process data according to VYRA's instructions. TikTok data is fetched when the user connects a LIVE and is also covered by TikTok's terms. Appropriate safeguards shall be used for transfers outside the EU/EEA.",
    'Lagringstid': 'Retention',
    'Aktiva kontouppgifter sparas så länge kontot finns. Utgångna sessioner och engångslänkar rensas automatiskt. Säkerhetsloggar rensas normalt efter 180 dagar. Efter en begäran om kontoborttagning finns en ångerperiod på 7 dagar, därefter raderas kontot och ägda workspace-data. Uppgifter som måste bevaras enligt lag kan undantas.':
      'Active account data is kept as long as the account exists. Expired sessions and one-time links are removed automatically. Security logs are normally removed after 180 days. After a request to delete the account there is a 7-day cancellation period, after which the account and owned workspace data are deleted. Data that must be kept by law may be exempt.',
    'Cookies och lokal lagring': 'Cookies and local storage',
    'VYRA använder endast strikt nödvändiga cookies för säker inloggning och CSRF-skydd. Sessionscookien är HttpOnly, Secure och SameSite=Strict. Lokala inställningar kan sparas i webbläsarens localStorage för att komma ihåg layout och preferenser. Inga annonserings- eller spårningscookies används i denna version, därför visas ingen vilseledande samtyckesbanner. Webbplatsen använder cookielös webbanalys (Plausible, EU-hostad) som inte lagrar någon information på din enhet och inte sätter cookies. Denna mätning sker med stöd av berättigat intresse och omfattar sidvisningar samt anonyma händelser: registrering och nedladdningsklick från webbläsaren, samt aggregerade räknare för första sändning, påbörjad provperiod och genomförd betalning som skickas från våra servrar. Ingen av händelserna bär konto-, workspace- eller enhetsidentifierare, och de kan inte kopplas till en enskild användare. Inga personuppgifter samlas in och ingen data delas med tredje part utöver Plausible som databehandlare.':
      "VYRA only uses strictly necessary cookies for secure login and CSRF protection. The session cookie is HttpOnly, Secure and SameSite=Strict. Local settings may be saved in the browser's localStorage to remember layout and preferences. No advertising or tracking cookies are used in this version, which is why no misleading consent banner is shown. The website uses cookieless web analytics (Plausible, EU-hosted) that stores no information on your device and sets no cookies. This measurement is based on legitimate interest and covers page views and anonymous events: sign-ups and download clicks from the browser, plus aggregated counters for first broadcast, started trial and completed payment sent from our servers. None of the events carries account, workspace or device identifiers, and they cannot be linked to an individual user. No personal data is collected and no data is shared with third parties other than Plausible as data processor.",
    'Du kan begära tillgång, rättelse, dataportabilitet, begränsning, invändning och radering. Kontoexport och kontoborttagning finns under Inställningar. Du kan också kontakta privacy@vyralive.app och har rätt att lämna klagomål till Integritetsskyddsmyndigheten.':
      'You can request access, rectification, data portability, restriction, objection and erasure. Account export and account deletion are found under Settings. You can also contact privacy@vyralive.app and have the right to lodge a complaint with the Swedish Authority for Privacy Protection (IMY).',
    'Säkerhet och ändringar': 'Security and changes',
    'VYRA använder krypterade anslutningar, hashade lösenord och tokens, åtkomstkontroll, MFA och säkerhetsloggning. Ingen tjänst kan garantera absolut säkerhet. Väsentliga policyändringar meddelas i tjänsten eller via e-post innan de börjar gälla.':
      'VYRA uses encrypted connections, hashed passwords and tokens, access control, MFA and security logging. No service can guarantee absolute security. Material policy changes are announced in the service or by email before they take effect.',
    'Villkor': 'Terms',
    'Integritetskontakt': 'Privacy contact',

    // ---- terms.html -------------------------------------------------------------------------------
    'Användarvillkor · VYRA': 'Terms of use · VYRA',
    'Dessa villkor reglerar användningen av VYRA-webbplatsen, desktopappen, LIVE-anslutningen och tillhörande molntjänster.':
      'These terms govern the use of the VYRA website, the desktop app, the LIVE connection and related cloud services.',
    'VYRA är ett oberoende verktyg och är inte sponsrat, godkänt eller drivet av TikTok. Frågor om vem som tillhandahåller tjänsten skickas till':
      'VYRA is an independent tool and is not sponsored, endorsed or operated by TikTok. Questions about who provides the service are sent to',
    'Konto och behörighet': 'Account and eligibility',
    'Du måste lämna korrekta kontouppgifter, skydda dina inloggningsuppgifter och vara minst 18 år eller ha en vårdnadshavares godkännande där det är tillåtet. Du ansvarar för aktiviteter i ditt konto och för att workspace-behörigheter tilldelas rätt personer.':
      "You must provide accurate account details, protect your login credentials and be at least 18 years old or have a guardian's consent where permitted. You are responsible for activity in your account and for granting workspace permissions to the right people.",
    'Premium, gratisperiod och betalning': 'Premium, free trial and payment',
    'VYRA Premium kostar 15 USD per månad. Nya kvalificerade kunder får en gratis provperiod på 3 dagar. Om du inte säger upp innan provperioden slutar övergår den automatiskt till ett betalt månadsabonnemang. Abonnemanget förnyas automatiskt varje månad tills det sägs upp. Skatter och eventuell valutaväxling kan tillkomma.':
      'VYRA Premium costs 15 USD per month. New eligible customers get a free 3-day trial. If you do not cancel before the trial ends, it automatically becomes a paid monthly subscription. The subscription renews automatically every month until it is cancelled. Taxes and any currency conversion may apply.',
    'Du kan säga upp direkt i VYRA eller under Automatiska betalningar i ditt PayPal-konto. Betalningen sker via PayPal, med PayPal-saldo eller kort. Efter uppsägning behåller du normalt åtkomsten till den betalda periodens slut och inga nya perioder debiteras. Lagstadgad ångerrätt och återbetalningsrätt påverkas inte av villkoren.':
      'You can cancel right in VYRA or under Automatic payments in your PayPal account. Payment is made through PayPal, with your PayPal balance or a card. After cancelling you normally keep access until the end of the paid period, and no new periods are charged. Statutory withdrawal and refund rights are not affected by these terms.',
    'Tillåten användning': 'Permitted use',
    'Du får skapa och visa lagliga overlays och automationer för egna eller behöriga LIVE-sändningar. Du får inte använda VYRA för bedrägeri, trakasserier, intrång, manipulation av plattformar, skadlig kod, olagligt spelinnehåll eller innehåll som bryter mot TikToks eller andra anslutna tjänsters regler.':
      "You may create and show lawful overlays and automations for your own or authorized LIVE broadcasts. You may not use VYRA for fraud, harassment, intrusion, platform manipulation, malicious code, illegal gambling content or content that breaks TikTok's or other connected services' rules.",
    'Ditt innehåll': 'Your content',
    'Du behåller rättigheterna till ditt material och ger VYRA en begränsad rätt att lagra, bearbeta och visa det endast för att leverera tjänsten. Du ansvarar för att du har rättigheter till bilder, ljud, profilbilder, varumärken och annat innehåll du använder.':
      'You keep the rights to your material and give VYRA a limited right to store, process and display it only to deliver the service. You are responsible for having the rights to images, sounds, profile pictures, trademarks and other content you use.',
    'VYRAs rättigheter': "VYRA's rights",
    'Programvara, design, varumärke, mallar och egenutvecklade system tillhör VYRA eller dess licensgivare. Abonnemanget ger en begränsad, personlig eller workspace-baserad nyttjanderätt. Det är inte tillåtet att kringgå åtkomstkontroller, sälja vidare tjänsten, extrahera skyddade tillgångar eller kopiera proprietär serverlogik.':
      'Software, design, trademark, templates and in-house systems belong to VYRA or its licensors. The subscription gives a limited, personal or workspace-based right of use. It is not permitted to bypass access controls, resell the service, extract protected assets or copy proprietary server logic.',
    'Tillgänglighet och tredjepart': 'Availability and third parties',
    'VYRA strävar efter hög tillgänglighet men kan behöva underhållas eller påverkas av TikTok, PayPal, nätverk och andra tredjeparter. Funktioner kan ändras när plattformars API:er eller regler ändras. VYRA garanterar inte en viss LIVE-intäkt, tittarnivå eller exponering.':
      "VYRA aims for high availability but may need maintenance or be affected by TikTok, PayPal, networks and other third parties. Features may change when platforms' APIs or rules change. VYRA does not guarantee any particular LIVE income, viewer level or exposure.",
    'Avstängning och upphörande': 'Suspension and termination',
    'VYRA får begränsa eller stänga av konto vid säkerhetsrisk, betalningsproblem eller allvarligt regelbrott. Du kan exportera dina uppgifter och begära kontoborttagning i Inställningar. Kontoborttagning har en ångerperiod på 7 dagar och stoppar automatisk abonnemangsförnyelse.':
      'VYRA may restrict or suspend an account in case of security risk, payment problems or serious rule violations. You can export your data and request account deletion in Settings. Account deletion has a 7-day cancellation period and stops automatic subscription renewal.',
    'Ansvar och lag': 'Liability and law',
    'VYRA ansvarar inte för indirekta skador, utebliven intäkt eller fel hos tredjeparter i den utsträckning lagen tillåter. Begränsningen påverkar inte ansvar som inte får begränsas enligt tvingande konsumenträtt. Svensk lag tillämpas och konsumenter behåller skyddet i sitt bosättningsland. Tvist kan även prövas av Allmänna reklamationsnämnden där det är tillämpligt.':
      'VYRA is not liable for indirect damage, lost income or errors by third parties to the extent the law allows. This limitation does not affect liability that cannot be limited under mandatory consumer law. Swedish law applies and consumers keep the protection of their country of residence. Disputes may also be heard by the Swedish National Board for Consumer Disputes (ARN) where applicable.',
    'Kontakt och ändringar': 'Contact and changes',
    'Kontakta': 'Contact',
    '. Väsentliga ändringar meddelas innan de börjar gälla. Fortsatt användning efter ikraftträdandet innebär att de nya villkoren gäller, i den utsträckning lagen tillåter.':
      '. Material changes are announced before they take effect. Continued use after they take effect means the new terms apply, to the extent the law allows.',
    'Integritet': 'Privacy',

    // ---- status.html + status-client.js -----------------------------------------------------------
    'Driftstatus · VYRA': 'System status · VYRA',
    'Offentlig driftinformation': 'Public service information',
    'Kontrollerar systemen…': 'Checking the systems…',
    'Delar': 'Components',
    'Kontrollerar…': 'Checking…',
    'Senaste incidenter': 'Recent incidents',
    'Laddar…': 'Loading…',
    '© 2026 VYRA · Uppdateras automatiskt var 60:e sekund': '© 2026 VYRA · Updates automatically every 60 seconds',
    'Fungerar': 'Operational',
    'Inloggning och molnsynk': 'Login and cloud sync',
    'Realtid till overlay och studio': 'Real-time to overlay and studio',
    'TikTok-anslutning och betalning': 'TikTok connection and payments',
    'Ingen automatisk kontroll': 'No automatic check',
    'Störning': 'Disruption',
    'Kunde inte kontrolleras': 'Could not be checked',
    'TikTok-anslutningen och betalningen kontrolleras inte automatiskt här. Störningar där publiceras som incidenter nedan.':
      'The TikTok connection and payments are not checked automatically here. Disruptions there are published as incidents below.',
    'Alla system fungerar': 'All systems operational',
    'Nedsatt funktion': 'Degraded performance',
    'Större driftstörning': 'Major outage',
    'Status kunde inte hämtas': 'Status could not be fetched',
    'Försök igen om en stund.': 'Try again in a moment.',
    'Statusservern svarar inte just nu.': 'The status server is not responding right now.',
    'Inga incidenter rapporterade de senaste 7 dagarna.': 'No incidents reported in the last 7 days.',

    // ---- prova-rutan, de två styrkorna och galleriet 2026-11-22 (Webbdesignern) ------------------
    "Prova en effekt": "Try an effect",
    "Tryggt att komma igång": "Safe to get started",
    "Finns i Microsoft Store": "Available in the Microsoft Store",
    "Koppla ditt konto säkert med TikToks officiella inloggning": "Connect your account securely with TikTok's official login",
    "PROVA DIREKT · UTAN KONTO": "TRY IT NOW · NO ACCOUNT",
    "Skicka en gåva och se vad som händer": "Send a gift and see what happens",
    "Tryck på en gåva. Gift Campaign spelar just den gåvans egen video, och räknaren följer gåvan, precis som i din LIVE.": "Tap a gift. Gift Campaign plays that gift's own video, and the counter follows the gift, just like in your LIVE.",
    "Välj en gåva": "Pick a gift",
    "Välj design": "Choose a design",
    "Inspelat i OBS med VYRA:s overlay och riktiga gåvohändelser. Ingen inloggning och inget ljud.": "Recorded in OBS with VYRA's overlay and real gift events. No login and no sound.",
    "Se alla designer i galleriet": "See all designs in the gallery",
    "Gift Campaign i designen Fokus": "Gift Campaign in the Fokus design",
    "Gift Campaign i designen Classic": "Gift Campaign in the Classic design",
    "Gift Campaign i designen Gåvoflöde": "Gift Campaign in the Gift Flow design",
    "Väntar på en gåva": "Waiting for a gift",
    "Lion spelar sin egen video": "Lion plays its own video",
    "Gorilla spelar sin egen video": "Gorilla plays its own video",
    "Bläddra i galleriet": "Browse the gallery",
    "Galleriet": "Gallery",
    "Varje familj finns i flera designer, och allt styrs från samma studio. Bläddra bland dem i galleriet, eller öppna dem i studion när du har skapat ett konto.": "Each family comes in several designs, all controlled from the same studio. Browse them in the gallery, or open them in the studio once you have created an account.",
    "Galleriet — VYRA:s widgetdesigner för LIVE Streaming": "Gallery — VYRA widget designs for LIVE Streaming",
    "Bläddra bland VYRA:s widgetdesigner för din LIVE Streaming: gåvor, topplistor, mål, fans, battle, chatt och spel. Varje design har en egen länk.": "Browse VYRA widget designs for your LIVE Streaming: gifts, leaderboards, goals, fans, battle, chat and games. Every design has its own link.",
    "Gåvor, topplistor, mål, fans, battle, chatt och spel. Varje design har en egen länk.": "Gifts, leaderboards, goals, fans, battle, chat and games. Every design has its own link.",
    "GALLERIET": "GALLERY",
    "Designer för din LIVE": "Designs for your LIVE",
    "Bläddra bland VYRA:s widgetdesigner, familj för familj. Varje design har en egen länk som du kan dela i chatten.": "Browse VYRA widget designs, family by family. Every design has its own link that you can share in chat.",
    "Prova en effekt utan konto": "Try an effect without an account",
    "Kategorier": "Categories",
    "Bilderna är inspelningar ur VYRA:s overlay, förhandsbilder ur katalogen och designernas målade ramar. I din LIVE fylls de med dina tittares namn, gåvor och siffror. Designer utan bild här ser du i studion när du har skapat ett konto.": "The pictures are recordings from VYRA's overlay, previews from the catalog and the designs' painted frames. In your LIVE they fill up with your viewers' names, gifts and numbers. Designs without a picture here can be seen in the studio once you have created an account.",
    "3 dagar gratis, därefter 15 USD/månad. Säg upp innan så dras inget.": "3 days free, then 15 USD/month. Cancel before and nothing is charged.",
    "Startsidan": "Home",
    "Kopiera länk": "Copy link",
    "Länken är kopierad": "Link copied",
    "Det som händer när tittarna skickar gåvor.": "What happens when viewers send gifts.",
    "Vem som ger mest, gillar mest och håller streaken längst.": "Who gives the most, likes the most and keeps the longest streak.",
    "Mål och mätare": "Goals and meters",
    "Kvällens mål, så att tittarna ser hur nära ni är.": "Tonight's goal, so viewers can see how close you are.",
    "Fans och nivåer": "Fans and levels",
    "Fira tittarna som går upp i nivå eller följer dig.": "Celebrate viewers who level up or follow you.",
    "För dina battles: MVP, firanden och klipp.": "For your battles: MVP, celebrations and clips.",
    "Chatt och spel": "Chat and games",
    "Låt tittarna vara med: avatarer, spel och låtönskningar.": "Let viewers join in: avatars, games and song requests.",
    "Varje gåva spelar sin egen video. Finns liggande och stående.": "Every gift plays its own video. Available in landscape and portrait.",
    "En glasburk för gåvorna, med ett djur per modell.": "A glass jar for the gifts, with one animal per model.",
    "Kvällens största gåva.": "Tonight's biggest gift.",
    "Den som senast gav en gåva, gillade, delade eller prenumererade.": "The latest viewer to send a gift, like, share or subscribe.",
    "Gåvorna som fyrverkeri eller bubblor.": "Gifts as fireworks or bubbles.",
    "Dina tre största gifters på en pall, med en målad ram per design.": "Your three biggest gifters on a podium, with a painted frame per design.",
    "Top Like, Top Coins och Top Points": "Top Like, Top Coins and Top Points",
    "Samma design för alla tre topplistorna.": "The same design for all three leaderboards.",
    "Tittarnas längsta streak.": "Viewers' longest streak.",
    "Rörliga mål som rund ring, liggande list eller stående torn.": "Animated goals as a round ring, a horizontal rail or an upright tower.",
    "Stilrena mål i nio former.": "Clean goals in nine shapes.",
    "Ett hjärtmål i tolv teman.": "A heart goal in twelve themes.",
    "Hjärtan och moln": "Hearts and clouds",
    "Transparenta hjärt- och molneffekter. Tryck på ett kort för att spela.": "Transparent heart and cloud effects. Tap a card to play.",
    "En mätare som töms hela tiden, så tittarna måste hålla den uppe.": "A meter that keeps draining, so viewers have to keep it up.",
    "Hjärtan stiger ur en portal när tittarna tappar på skärmen.": "Hearts rise from a portal when viewers tap the screen.",
    "När en tittare går upp i fan club-nivå. Sex designer har guldhjärta.": "When a viewer reaches a new fan club level. Six designs have a golden heart.",
    "Milstolpen när en tittare når nivå 50.": "The milestone when a viewer reaches level 50.",
    "När en tittare går upp i gifter-nivå.": "When a viewer reaches a new gifter level.",
    "Ett emblem för dina guardians.": "An emblem for your guardians.",
    "Välkomnar nya följare.": "Welcomes new followers.",
    "En alert som växlar mellan dina sociala konton.": "An alert that rotates between your social accounts.",
    "Kvällens MVP i en målad ram.": "Tonight's MVP in a painted frame.",
    "Battle MVP-firande": "Battle MVP celebration",
    "Koreografin när MVP:n koras.": "The choreography when the MVP is crowned.",
    "Battle-paket": "Battle packs",
    "Hela paket med klippen Tap Tap, X2, X3, Glove och Snipe. Tryck för att spela Glove.": "Full packs with the clips Tap Tap, X2, X3, Glove and Snipe. Tap to play Glove.",
    "En animerad avatar i din LIVE. Tryck för att spela.": "An animated avatar in your LIVE. Tap to play.",
    "Tittarna skriver ordet i chatten, och den som först skriver rätt får poäng.": "Viewers type the word in chat, and the first to get it right scores points.",
    "Frågor som tittarna svarar på i chatten.": "Questions that viewers answer in chat.",
    "En nedräkning till när skattkistan i din LIVE öppnas.": "A countdown to when the treasure chest in your LIVE opens.",
    "Tittarna önskar låtar.": "Viewers request songs.",
    "En rondtimer med alert och ljud.": "A round timer with alert and sound.",
    "Lyfter fram en tittare i bild.": "Puts a viewer in the spotlight.",
    "En gåvoscen där tittarnas gåvor kastar ägg, glass eller vattenmelon på Bertil.": "A gift scene where viewers' gifts throw eggs, ice cream or watermelon at Bertil.",
    "Kodad ram": "Coded frame",
    "Prism stående": "Prism portrait",
    "Prism liggande": "Prism landscape",
    "Metall": "Metal",
    "Ljusring": "Light ring",
    "Rak bar": "Straight bar",
    "Mätare": "Gauge",
    "Steg": "Steps",
    "Bara siffra": "Number only",
    "Stående": "Portrait",
    "Smal med pil": "Slim with arrow",
    "Stående pill": "Portrait pill",
    "Profilhjärtan": "Profile hearts",
    "Fallande hjärtan": "Falling hearts",
    "Hjärtmoln": "Heart cloud",
    "Glödande hjärtmoln": "Glowing heart cloud",
    "Kristallhjärtan": "Crystal hearts",
    "Stjärnstoft": "Stardust",
    "Blixtmoln": "Lightning cloud",
    "Organiskt moln": "Organic cloud",
    "Levande moln": "Living cloud",
    "Profil i orbit": "Profile in orbit",
    "Stort nivånummer": "Big level number",
    "Diamantstapel": "Diamond stack",
    "Sidobadge": "Side badge",
    "Diamantreveal": "Diamond reveal",
    "Orbitnivå": "Orbit level",
    "Stigande nivåer": "Rising levels",
    "Myntvändning": "Coin flip",
    "Kompakt duo": "Compact duo",
    "Blå kristall": "Blue crystal",
    "Grön aura": "Green aura",
    "Glanskort": "Gloss card",
    "Ikon som öppnas": "Opening icon",
    "Guldkrona": "Gold crown",
    "Chattavatar 2 helkropp": "Chat avatar 2 full body",
    "Frågerad": "Question row",
    "Spelkort": "Game card",
    "Skattkista som rad": "Treasure chest row",
    "Boxgame-klocka": "Boxgame clock",
  };

  // Texter med ett värde i. Ersättningen får $1 osv. från uttrycket.
  const monster = [
    [/^Senast kontrollerad (.+?) · statusen är inte färsk$/, 'Last checked $1 · the status is not fresh'],
    [/^Senast kontrollerad (.+)$/, 'Last checked $1'],
    [/^Länk till (.+)$/, 'Link to $1'],
    // Temaknapparna på startsidan byter bildens alt-text (landing-natt.js).
    [/^Temat (.+) i VYRA:s studio$/, 'The $1 theme in the VYRA studio'],
    [/^Spela ([A-Z].*)$/, 'Play $1'],
    [/^Pausa ([A-Z].*)$/, 'Pause $1'],
    [/^Senaste lyckade kontroll (.+?) · statusen är inte färsk\. Försök igen om en stund\.$/, 'Last successful check $1 · the status is not fresh. Try again in a moment.'],
  ];

  window.VyraSprakEn = { text, monster };
})();
