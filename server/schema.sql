CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text NOT NULL UNIQUE,
  password_hash text NOT NULL, display_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(), disabled_at timestamptz
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_secret_enc text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_enabled_at timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_recovery_hashes jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_count integer NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS deletion_requested_at timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_platform_admin boolean NOT NULL DEFAULT false;
-- KUNDNUMMER: sex siffror som kunden kan läsa upp för supporten (visas som VY-123456). Det är ingen
-- hemlighet och ger aldrig tillgång till något. Räknaren sprids ut över 100000-999999 med ett primtal som
-- saknar gemensam faktor med 900000: varje nummer blir unikt utan att avslöja hur många kunder VYRA har.
CREATE SEQUENCE IF NOT EXISTS kundnummer_seq;
ALTER TABLE users ADD COLUMN IF NOT EXISTS kundnummer integer NOT NULL
  DEFAULT (100000 + (nextval('kundnummer_seq') * 7368787) % 900000)::integer;
CREATE UNIQUE INDEX IF NOT EXISTS users_kundnummer_idx ON users(kundnummer);
CREATE TABLE IF NOT EXISTS auth_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK(purpose IN ('verify_email','reset_password')),
  token_hash text NOT NULL UNIQUE, expires_at timestamptz NOT NULL,
  consumed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS auth_tokens_active_idx ON auth_tokens(token_hash,expires_at) WHERE consumed_at IS NULL;
CREATE TABLE IF NOT EXISTS workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL,
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS workspace_members (
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner','admin','editor','viewer')),
  created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(workspace_id,user_id)
);
CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE, csrf_hash text NOT NULL, expires_at timestamptz NOT NULL,
  last_seen_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now(),
  ip_hash text, user_agent text
);
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS mfa_verified_at timestamptz;
-- Håll mig inloggad (2026-10-21): rutan ikryssad vid inloggningen. Styr kakans Max-Age och att
-- expires_at rullar; default false = exakt beteendet före kolumnen fanns.
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS remember boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS sessions_active_token_idx ON sessions(token_hash,expires_at);
CREATE TABLE IF NOT EXISTS overlays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name text NOT NULL, state jsonb NOT NULL DEFAULT '{}'::jsonb, version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS overlays_workspace_idx ON overlays(workspace_id,updated_at DESC);
CREATE TABLE IF NOT EXISTS overlay_access_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), overlay_id uuid NOT NULL REFERENCES overlays(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE, label text NOT NULL DEFAULT 'OBS',
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz,
  last_used_at timestamptz, revoked_at timestamptz
);
CREATE INDEX IF NOT EXISTS overlay_access_overlay_idx ON overlay_access_tokens(overlay_id,created_at DESC);
CREATE INDEX IF NOT EXISTS overlay_access_expiry_idx ON overlay_access_tokens(expires_at) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS overlay_access_active_token_idx ON overlay_access_tokens(token_hash) WHERE revoked_at IS NULL;
CREATE TABLE IF NOT EXISTS media_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  uploaded_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  object_key text NOT NULL UNIQUE, original_name text NOT NULL, content_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK(size_bytes>0), sha256 text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','ready','quarantined','deleted')),
  created_at timestamptz NOT NULL DEFAULT now(), ready_at timestamptz, deleted_at timestamptz
);
ALTER TABLE media_assets ALTER COLUMN uploaded_by DROP NOT NULL;
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM pg_constraint WHERE conname='media_assets_uploaded_by_fkey' AND confdeltype<>'n') THEN
    ALTER TABLE media_assets DROP CONSTRAINT media_assets_uploaded_by_fkey;
  END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='media_assets_uploaded_by_fkey') THEN
    ALTER TABLE media_assets ADD CONSTRAINT media_assets_uploaded_by_fkey FOREIGN KEY(uploaded_by) REFERENCES users(id) ON DELETE SET NULL;
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS media_workspace_idx ON media_assets(workspace_id,created_at DESC);
CREATE INDEX IF NOT EXISTS media_pending_idx ON media_assets(created_at) WHERE status='pending';
CREATE TABLE IF NOT EXISTS billing_customers (
  workspace_id uuid PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
  stripe_customer_id text NOT NULL UNIQUE, trial_started_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE billing_customers ADD COLUMN IF NOT EXISTS trial_started_at timestamptz;
CREATE TABLE IF NOT EXISTS subscriptions (
  workspace_id uuid PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
  stripe_subscription_id text UNIQUE, stripe_price_id text, plan text NOT NULL DEFAULT 'free'
    CHECK(plan IN ('free','premium')),
  status text NOT NULL DEFAULT 'inactive', current_period_end timestamptz, trial_end timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS billing_events (
  stripe_event_id text PRIMARY KEY, event_type text NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS notification_outbox (
  id bigserial PRIMARY KEY, workspace_id uuid REFERENCES workspaces(id) ON DELETE CASCADE,
  recipient text NOT NULL, template text NOT NULL, payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  dedupe_key text NOT NULL UNIQUE, attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(), sent_at timestamptz,
  last_error text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notification_pending_idx ON notification_outbox(next_attempt_at) WHERE sent_at IS NULL;
CREATE INDEX IF NOT EXISTS notification_retry_idx ON notification_outbox(attempts,next_attempt_at) WHERE sent_at IS NULL;
CREATE TABLE IF NOT EXISTS audit_log (
  id bigserial PRIMARY KEY, workspace_id uuid, actor_user_id uuid, action text NOT NULL,
  target_type text, target_id text, metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_workspace_created_idx ON audit_log(workspace_id,created_at DESC);
CREATE INDEX IF NOT EXISTS audit_actor_created_idx ON audit_log(actor_user_id,created_at DESC);
CREATE TABLE IF NOT EXISTS support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  workspace_id uuid REFERENCES workspaces(id) ON DELETE SET NULL,
  category text NOT NULL CHECK(category IN ('technical','billing','account','tiktok','feedback','other')),
  subject text NOT NULL, message text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','waiting','resolved','closed')),
  priority text NOT NULL DEFAULT 'normal' CHECK(priority IN ('low','normal','high','urgent')),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS support_tickets_user_idx ON support_tickets(user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS support_tickets_queue_idx ON support_tickets(status,priority,created_at);
CREATE TABLE IF NOT EXISTS support_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), ticket_id uuid NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  author_user_id uuid REFERENCES users(id) ON DELETE SET NULL, message text NOT NULL,
  is_staff boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS client_error_reports (
  id bigserial PRIMARY KEY, user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  fingerprint text NOT NULL, message text NOT NULL, source text, stack text, context text,
  occurrences integer NOT NULL DEFAULT 1, first_seen_at timestamptz NOT NULL DEFAULT now(), last_seen_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id,fingerprint)
);
CREATE INDEX IF NOT EXISTS client_errors_recent_idx ON client_error_reports(last_seen_at DESC);
CREATE TABLE IF NOT EXISTS platform_incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL,
  status text NOT NULL CHECK(status IN ('investigating','identified','monitoring','resolved')),
  impact text NOT NULL CHECK(impact IN ('minor','major','critical')),
  message text NOT NULL, started_at timestamptz NOT NULL DEFAULT now(), resolved_at timestamptz,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL, updated_at timestamptz NOT NULL DEFAULT now()
);
-- One row per workspace that should have a live tiktok-bridge running against a TikTok account.
-- connection-manager.js's startAll() reads WHERE active=true on startup/restart to know which
-- bridges to spawn.
CREATE TABLE IF NOT EXISTS tiktok_connections (
  workspace_id uuid PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
  tiktok_username text NOT NULL, active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tiktok_connections_active_idx ON tiktok_connections(workspace_id) WHERE active;

-- Live-driven goals. Progress is the server's, so a layout link and a widget link for the same
-- widget id read one row and cannot drift, and a reload or a Railway restart cannot reset a goal.
-- The displayed number is baseline + progress: "start value" and "reset" stay separate ideas, so a
-- reset never discards the number the streamer typed.
CREATE TABLE IF NOT EXISTS goal_runtime (
  overlay_id  uuid    NOT NULL REFERENCES overlays(id) ON DELETE CASCADE,
  widget_id   text    NOT NULL,
  metric      text    NOT NULL CHECK (metric IN ('follows','likes','shares','gifts','diamonds',
                                                   -- ADDITIVT TILLAGG. unique_gift_senders matas
                                                   -- ALDRIG av contributionsFor() — den finns just
                                                   -- for att den generella "varje gava raknas"-vagen
                                                   -- inte ska rora Heart Me Goal. Endast
                                                   -- heart-me-goal.js okar den, och bara nar
                                                   -- engangsliggaren skapade en ny rad.
                                                   'unique_gift_senders')),
  baseline    bigint  NOT NULL DEFAULT 0 CHECK (baseline >= 0),
  progress    bigint  NOT NULL DEFAULT 0 CHECK (progress >= 0),
  target      bigint  NOT NULL DEFAULT 1000 CHECK (target > 0),
  epoch       integer NOT NULL DEFAULT 1 CHECK (epoch >= 1),
  revision    bigint  NOT NULL DEFAULT 0 CHECK (revision >= 0),
  reset_at    timestamptz,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (overlay_id, widget_id)
);
CREATE INDEX IF NOT EXISTS goal_runtime_metric_idx ON goal_runtime(overlay_id,metric);

-- revision is what the browser orders frames by, and it is the only field that can do the job.
-- updated_at cannot: now() is transaction_timestamp(), the transaction's START, so two overlapping
-- writes can commit in the opposite order to their timestamps. epoch says which run a number belongs
-- to, not which of two writes came last. So: one counter per row, bumped by every statement that
-- changes what a frame carries, in the same transaction as the change itself.
--
-- bigint rather than integer because it is never reset — a busy goal takes one step per event — and
-- it is carried as a string of digits all the way to the widget, because past 2^53 two distinct
-- revisions round to the same double and the newer one would look stale.
--
-- Separate ALTER because CREATE TABLE IF NOT EXISTS does nothing to a table that already exists,
-- and every production row predates this column. DEFAULT 0 starts them all at the same place; the
-- first write after the migration is 1 and every client sees it as newer.
ALTER TABLE goal_runtime ADD COLUMN IF NOT EXISTS revision bigint NOT NULL DEFAULT 0;
-- ADDITIV UTOKNING AV METRIKVILLKORET (unique_gift_senders, Heart Me Goal).
--
-- EXAKT SAMMA FALLA som revision-kolumnen ovan och trial_end nedan: CREATE TABLE IF NOT EXISTS gor
-- ingenting alls med en tabell som redan finns, sa den utokade CHECK-listan i definitionen ovan
-- nar ALDRIG en befintlig databas. Utan det har blocket hade varje overlay-sparning med en Heart
-- Me Goal kraschat pa "violates check constraint goal_runtime_metric_check" i produktion.
--
-- Villkoret sokes pa sin DEFINITION, inte pa sitt namn: en tabell som en gang skapats med ett annat
-- constraint-namn hade annars behallit det gamla villkoret tyst. Blocket ar idempotent — kanner
-- villkoret redan metriken gors ingenting, sa en omkorning av schema.sql (varje deploy) ar en no-op.
DO $$
DECLARE gammalt text;
BEGIN
  SELECT conname INTO gammalt FROM pg_constraint
   WHERE conrelid = 'goal_runtime'::regclass AND contype = 'c'
     AND pg_get_constraintdef(oid) LIKE '%diamonds%'
     AND pg_get_constraintdef(oid) NOT LIKE '%unique_gift_senders%'
   LIMIT 1;
  IF gammalt IS NOT NULL THEN
    EXECUTE format('ALTER TABLE goal_runtime DROP CONSTRAINT %I', gammalt);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conrelid = 'goal_runtime'::regclass AND contype = 'c'
                    AND pg_get_constraintdef(oid) LIKE '%unique_gift_senders%') THEN
    ALTER TABLE goal_runtime ADD CONSTRAINT goal_runtime_metric_check
      CHECK (metric IN ('follows','likes','shares','gifts','diamonds','unique_gift_senders'));
  END IF;
END $$;
-- CREATE TABLE IF NOT EXISTS hoppas over for en tabell som redan finns, sa en ny kolumn nar
-- ALDRIG en befintlig databas utan den har raden. Utan den hade webhookens INSERT kraschat pa
-- "column trial_end does not exist" i produktion, och varje prenumerationshandelse gatt forlorad.
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS trial_end timestamptz;

-- One row per event that actually moved a goal. The FK matters more here than anywhere else in this
-- file: this is the highest-volume table in the system, and without ON DELETE CASCADE a deleted
-- workspace would leave millions of rows nothing could ever reference again. Rows are only written
-- when at least one goal matches the event's metrics, so an account with no like goal never grows a
-- row per like.
CREATE TABLE IF NOT EXISTS goal_event_apply (
  workspace_id uuid        NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  event_id     text        NOT NULL,
  applied_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, event_id)
) WITH (fillfactor = 90);
CREATE INDEX IF NOT EXISTS goal_event_apply_sweep_idx ON goal_event_apply(applied_at);

-- Backfill: existing saved goals keep their number as baseline, progress starts at zero, so nobody
-- sees their figure jump. Idempotent, and only an optimisation — the read path upserts lazily, so a
-- goal without a runtime row can never break.
INSERT INTO goal_runtime (overlay_id, widget_id, metric, baseline, target)
SELECT o.id, w->>'id',
       CASE WHEN w->>'type' = 'templateHeartGoal' THEN 'unique_gift_senders'
            WHEN w->>'goalKind' = 'likes' THEN 'likes' ELSE 'follows' END,
       GREATEST(0, COALESCE((w->>'goalCurrent')::bigint, (w->>'heartCurrent')::bigint, 0)),
       GREATEST(1, COALESCE((w->>'goalTarget')::bigint, (w->>'heartTarget')::bigint, 1000))
  FROM overlays o, jsonb_array_elements(o.state->'widgets') w
 WHERE w->>'type' IN ('templateSocialGoal','templateHeartGoal')
   AND w->>'id' IS NOT NULL
ON CONFLICT (overlay_id, widget_id) DO NOTHING;

-- ENGANGSRATTNING AV BEFINTLIGA HEART ME GOAL-RADER.
--
-- Backfillen ovan ar ON CONFLICT DO NOTHING, och det ar syncGoalsFromState (goal-runtime.js:365)
-- ocksa. En rad som redan finns rors alltsa av INGEN av dem — sa varje Heart Me Goal som skapades
-- fore det har slappet hade behallit metric='likes' for alltid, och widgeten hade fortsatt rakna
-- TikTok-likes i produktion precis som i test-LIVE 2. Rattningen maste vara sin egen sats.
--
-- progress NOLLSTALLS: det ackumulerade talet ar likes och betyder ingenting for unika givare.
-- baseline star kvar — det ar startvardet streamern sjalv skrev in, och det ar en annan sak.
-- epoch okas, precis som resetGoal gor, sa klienten behandlar det som en nollstallning och inte som
-- att siffran hoppade bakat.
--
-- Idempotent: efter forsta korningen ar metric inte langre 'likes' for de raderna, sa WHERE traffar
-- ingenting. jsonb_typeof-vakten finns for att jsonb_array_elements kastar pa en state dar widgets
-- inte ar en array.
UPDATE goal_runtime g
   SET metric = 'unique_gift_senders', progress = 0, epoch = epoch + 1,
       revision = revision + 1, reset_at = now(), updated_at = now()
 WHERE g.metric = 'likes'
   AND EXISTS (
     SELECT 1 FROM overlays o, jsonb_array_elements(o.state->'widgets') w
      WHERE o.id = g.overlay_id
        AND jsonb_typeof(o.state->'widgets') = 'array'
        AND w->>'id' = g.widget_id
        AND w->>'type' = 'templateHeartGoal');

-- BRIN on applied_at instead of B-tree. Measured at 1 000 000 rows: 162,7 B/row against 175,4 with
-- the B-tree, a 7% saving, and the sweep's own selection is unaffected because the table is written
-- in applied_at order — exactly the shape BRIN is for. Replaces only this index; the primary key on
-- (workspace_id, event_id) is what enforces idempotency and is left alone.
DROP INDEX IF EXISTS goal_event_apply_sweep_idx;
CREATE INDEX IF NOT EXISTS goal_event_apply_sweep_brin
  ON goal_event_apply USING brin (applied_at);

-- Single-row target for /health/ready's write probe. The probe UPDATEs this row inside a
-- transaction it always rolls back, so the table never grows and no health check leaves data
-- behind — but the UPDATE still exercises the real write path (WAL, disk, read-only state), which
-- a temp table would not. `SELECT 1` alone reported a healthy database right through an outage
-- where reads worked and every write failed.
CREATE TABLE IF NOT EXISTS health_probe(
  id integer PRIMARY KEY,
  checked_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO health_probe(id) VALUES(1) ON CONFLICT(id) DO NOTHING;

-- Senast sedda fanklubbs- och gifternivå per tittare och arbetsyta.
--
-- Fan Level Up och Gifter Level Up höll tidigare den här jämförelsen i en Map i webbläsarens RAM.
-- Den dog med sidan, så en höjning kunde bara upptäckas om samma tittare syntes TVÅ gånger i SAMMA
-- sändning — och fanklubbsnivå rör sig på veckor. Widgetarna var därför tysta i praktiken.
--
-- Den bor på servern och inte i localStorage för att session-state.js gör den flik som inte äger
-- låset skrivskyddad, och under en sändning kör överlägget i OBS ofta bredvid en öppen Studio. En
-- ledger som skrivs vid varje event kan inte ligga i den fliken.
--
-- Nivåerna är NULL tills TikTok faktiskt rapporterat en: 0 betyder "ingen nivå", inte nivå noll,
-- och en tittare som inte gått med i fanklubben har inget `fansClub` i payloaden alls.
CREATE TABLE IF NOT EXISTS viewer_levels (
  workspace_id uuid    NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  viewer_id    text    NOT NULL,
  fan_level    integer CHECK (fan_level    BETWEEN 1 AND 50),
  gifter_level integer CHECK (gifter_level BETWEEN 1 AND 50),
  seen_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, viewer_id)
);

-- Gallringen väljer på ålder över hela tabellen och skrivs i seen_at-ordning — samma form som
-- goal_event_apply, och samma skäl att välja BRIN framför B-tree.
CREATE INDEX IF NOT EXISTS viewer_levels_sweep_brin
  ON viewer_levels USING brin (seen_at);

-- Strömningshistorik — underlaget för "All time" på framsidan.
--
-- Fram till nu räknades all statistik i webbläsaren (live-leaderboard.js -> localStorage). En
-- sändning utan Studio-fliken uppe hamnade därför aldrig i statistiken, ett datorbyte nollställde
-- den, och en rensad webbläsare raderade den. Uppmätt 2026-08-07: 5 dagar och 10 givare lokalt,
-- mot en konkurrents 472 givare sedan juni. Skillnaden är inte räknandet utan var det sker.
--
-- INGEN RÅ EVENTLOGG. Allt en analysvy visar är summor, och summor växer förutsägbart. En rå logg
-- hade vuxit med varje tapp i en likestorm; de tre tabellerna nedan har bunden tillväxt:
--
--   gifter_totals  en rad per givare           växer med publiken
--   daily_totals   en rad per dag              365 rader per år
--   slot_totals    en rad per veckodag+timme   FAST 168 rader, växer aldrig
--
-- Nyckeln bär tiktok_username för att statistiken följer TikTok-kontot. Byter streamern konto
-- blandas inte två publiker ihop — att slå ihop i efterhand går, att separera gör det inte.
--
-- Tiden lagras i UTC. Lagrades lokal tid låstes historiken till den tidszon användaren råkade ha
-- när raden skrevs, och veckodagsmönstret — hela poängen med "sänd torsdag–fredag 18–24" — blir
-- fel för den som flyttar. Klienten räknar om till lokal tid vid visning.
CREATE TABLE IF NOT EXISTS gifter_totals (
  workspace_id       uuid   NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  tiktok_username    text   NOT NULL,
  viewer_id          text   NOT NULL,
  display_name       text,
  avatar_url         text,
  gifts              bigint NOT NULL DEFAULT 0,
  diamonds           bigint NOT NULL DEFAULT 0,
  likes              bigint NOT NULL DEFAULT 0,
  best_gift_name     text,
  best_gift_diamonds bigint NOT NULL DEFAULT 0,
  first_seen         timestamptz NOT NULL DEFAULT now(),
  last_seen          timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, tiktok_username, viewer_id)
);

-- Topplistan sorterar på diamanter inom ett konto, och "sovande givare" på last_seen. Båda är
-- läsvägar som körs varje gång framsidan öppnas.
CREATE INDEX IF NOT EXISTS gifter_totals_topplista
  ON gifter_totals (workspace_id, tiktok_username, diamonds DESC);
CREATE INDEX IF NOT EXISTS gifter_totals_sovande_brin
  ON gifter_totals USING brin (last_seen);

CREATE TABLE IF NOT EXISTS daily_totals (
  workspace_id    uuid   NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  tiktok_username text   NOT NULL,
  day             date   NOT NULL,
  gifts           bigint NOT NULL DEFAULT 0,
  diamonds        bigint NOT NULL DEFAULT 0,
  likes           bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (workspace_id, tiktok_username, day)
);

-- Per-supporter daily history starts at deployment; lifetime totals are never backfilled as days.
CREATE TABLE IF NOT EXISTS gifter_daily (
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  tiktok_username text NOT NULL,
  viewer_id text NOT NULL,
  day date NOT NULL,
  gifts bigint NOT NULL DEFAULT 0,
  diamonds bigint NOT NULL DEFAULT 0,
  last_gift_name text,
  last_gift_diamonds bigint,
  last_gift_at timestamptz,
  PRIMARY KEY (workspace_id,tiktok_username,viewer_id,day)
);
CREATE TABLE IF NOT EXISTS supporter_notes (
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  tiktok_username text NOT NULL,
  viewer_id text NOT NULL,
  note text NOT NULL DEFAULT '',
  birthday text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id,tiktok_username,viewer_id)
);

-- Fast storlek: 7 veckodagar x 24 timmar per konto. Den här är underlaget för "bästa tid att sända"
-- och kan därför aldrig bli den tabell som växer sig dyr.
CREATE TABLE IF NOT EXISTS slot_totals (
  workspace_id    uuid     NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  tiktok_username text     NOT NULL,
  weekday         smallint NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  hour            smallint NOT NULL CHECK (hour    BETWEEN 0 AND 23),
  gifts           bigint   NOT NULL DEFAULT 0,
  diamonds        bigint   NOT NULL DEFAULT 0,
  likes           bigint   NOT NULL DEFAULT 0,
  PRIMARY KEY (workspace_id, tiktok_username, weekday, hour)
);

-- ================================================================================================
-- SÄNDNINGSIDENTITET. Vilken LIVE ett event tillhör, och därmed vad som får nollställas.
--
-- Empirin (uppmätt 2026-08-22, skrivskyddad sond): två separata LIVE på samma konto, samma dag
-- och samma deployment gav två OLIKA roomId. n = 2, en anslutning per sändning, så roomId:s
-- stabilitet GENOM en återanslutning är omätt. Modellen lovar därför inte mer än mätningen bär.
--
-- All DDL här är IF NOT EXISTS och ingen sats beror på att en tidigare lyckats: migrate.js kör
-- HELA schema.sql som en batch vid varje deploy, så en halvkörd migrering ska läkas av nästa.
-- Ingenting nedan ändrar, flyttar eller raderar befintliga mål, overlays, tokens eller historik.
-- ================================================================================================

-- Serverägd generation per TikTok-konto. `seq` ordnar bara INOM en bryggkörning; generationen
-- avgör VILKEN körning som får tala. Varken UUID-sortering eller klientklocka duger: den ena är
-- oordnad, den andra är någon annans klocka.
-- SERIALISERINGSPUNKT för generationstilldelningen. En rad per konto som ALLTID finns, så att det
-- går att ta ett radlås även vid den allra första registreringen.
--
-- UNIQUE(account_key, generation) ensamt räcker inte: två samtidiga registreringar läser båda
-- MAX(generation)=N, båda skriver N+1, och den ena kraschar på unikhetsfelet. Det är en legitim
-- registrering som förloras — bryggan har inte gjort något fel. Låset gör att den andra i stället
-- VÄNTAR, läser om max och får N+2.
--
-- Varför inte pg_advisory_xact_lock: capacity-gate.js:29 använder redan ett advisory-lås på en
-- FAST konstant, med en kommentar om att det bara håller så länge inget annat i databasen
-- använder samma nyckel. En hashad nyckel bredvid den är precis den samordningsskuld den varnar
-- för. En riktig rad är dessutom läsbar, felsökbar och syns i pg_locks med namn.
--
-- FOR NO KEY UPDATE, inte FOR UPDATE: krockar med sig självt (två registreringar serialiseras)
-- men inte med FOR KEY SHARE, så bridge_runs-INSERTs som refererar raden inte blockeras i onödan.
CREATE TABLE IF NOT EXISTS bridge_accounts (
  account_key text PRIMARY KEY,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bridge_runs (
  id            bigserial PRIMARY KEY,
  account_key   text    NOT NULL REFERENCES bridge_accounts(account_key) ON DELETE CASCADE,
  bridge_run_id text    NOT NULL,
  -- Serverägd och strikt stigande per konto. Sätts som COALESCE(MAX(generation),0)+1 inne i
  -- transaktionen — ALDRIG härledd ur bridge_run_id (en sträng utan ordning), ur started_at
  -- (klockor går isär och kan gå bakåt) eller ur id/insättningsordning (bigserial delas ut före
  -- commit, så två samtidiga körningar kan committa i omvänd ordning mot sina id).
  generation    bigint  NOT NULL CHECK (generation > 0),
  current       boolean NOT NULL DEFAULT true,
  max_seq       bigint  NOT NULL DEFAULT 0 CHECK (max_seq >= 0),
  started_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (account_key, bridge_run_id),
  -- UTAN DEN HÄR kan två samtidiga registreringar båda läsa MAX(generation)=N och båda skriva
  -- N+1. Då är generationen inte längre strikt stigande, och "vilken körning är nyare" blir
  -- obesvarbart — precis den ordningsfråga hela modellen finns för att undvika. Unikheten gör
  -- att databasen avvisar den andra i stället för att koden hoppas slippa kapplöpningen.
  UNIQUE (account_key, generation)
);
-- Exakt EN aktuell körning per konto. Två samtidiga registreringar kan alltså inte båda vinna.
CREATE UNIQUE INDEX IF NOT EXISTS bridge_runs_aktuell_idx ON bridge_runs(account_key) WHERE current;

CREATE TABLE IF NOT EXISTS stream_sessions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id    uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  room_id         text NOT NULL,
  account_key     text NOT NULL,
  bridge_run_id   text,
  started_at      timestamptz NOT NULL DEFAULT now(),
  ended_at        timestamptz,
  end_reason      text CHECK (end_reason IN ('bridge','timeout','ersatt','manuell')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  -- Refererbar för den sammansatta främmande nyckeln från pekaren nedan. Redundant mot PK i sig,
  -- men en sammansatt FK kräver en unik constraint över exakt de kolumner den pekar på.
  UNIQUE (id, workspace_id)
);
-- KRAV: samma AKTIVA rum är alltid samma session. Partiell — INTE en global
-- UNIQUE(workspace_id, room_id): två observationer räcker inte för att lova att TikTok aldrig
-- återanvänder ett roomId, och en global nyckel hade gjort bryggan omstartsoduglig den dagen.
CREATE UNIQUE INDEX IF NOT EXISTS stream_sessions_aktivt_rum_idx
  ON stream_sessions(workspace_id, room_id) WHERE ended_at IS NULL;
CREATE INDEX IF NOT EXISTS stream_sessions_ws_idx
  ON stream_sessions(workspace_id, started_at DESC);
CREATE INDEX IF NOT EXISTS stream_sessions_konto_idx
  ON stream_sessions(account_key, started_at DESC);

-- Vad är live NU. En rad per workspace: både låsobjekt och den enda plats som svarar på frågan.
-- SAMMANSATT FK, inte bara session_id. En enkel FK på session_id kontrollerar att sessionen
-- FINNS, inte att den tillhör samma workspace som pekaren — pekaren för workspace A hade kunnat
-- peka på en session i workspace B. Följden vore att nollställningen tittar på fel sändning:
-- ena kontots mål nollställs när det andra går live. Det är inte en teoretisk risk, det är den
-- enda sortens fel den här tabellen kan göra.
--
-- MATCH SIMPLE (standard) gör att FK:n är uppfylld så fort NÅGON kolumn är NULL, vilket är precis
-- vad vi vill när pekaren är tom: workspace_id är NOT NULL, session_id är det inte.
--
-- ON DELETE SET NULL (session_id) — kolumnlistan kräver PostgreSQL 15+. Railway kör 18.4 och
-- jobbet ovan avvisar allt som inte är major 18. Utan kolumnlistan hade Postgres försökt nolla
-- ÄVEN workspace_id, som är primärnyckel och NOT NULL, och raderingen hade fallit.
CREATE TABLE IF NOT EXISTS stream_session_pointer (
  workspace_id uuid PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
  session_id   uuid,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (session_id, workspace_id) REFERENCES stream_sessions(id, workspace_id)
    ON DELETE SET NULL (session_id)
);

-- Kvitto per (session, område). Skrivs i SAMMA transaktion som nollställningen: ett kvitto utan
-- reset gör att målen aldrig nollas för den sändningen, en reset utan kvitto kan köra om mitt i.
CREATE TABLE IF NOT EXISTS stream_session_reset (
  session_id uuid NOT NULL REFERENCES stream_sessions(id) ON DELETE CASCADE,
  scope      text NOT NULL,
  done_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (session_id, scope)
);

-- Transactional outbox. Raden skrivs i samma transaktion som sessionen och publiceras EFTER
-- commit. Aldrig inuti: en rollback hade då ljugit bort en händelse som redan skickats.
CREATE TABLE IF NOT EXISTS stream_event_outbox (
  id              bigserial PRIMARY KEY,
  workspace_id    uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  event_id        text NOT NULL UNIQUE,
  topic           text NOT NULL,
  payload         jsonb NOT NULL DEFAULT '{}'::jsonb,
  attempts        integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  published_at    timestamptz,
  parked_at       timestamptz,
  last_error      text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  -- LEASE. FOR UPDATE SKIP LOCKED racker inte: radlaset slapps vid COMMIT, och publiceringen sker
  -- EFTER commit — annars gors ett natverksanrop inne i en oppen transaktion. Leasen ar det som
  -- ager raden under sjalva publiceringen, och den overlever att transaktionen stangs.
  -- En krashad worker slapper aldrig sin lease; den LOPER UT, och claim-fragan tar da tillbaka
  -- raden utan att nagon stadare behover finnas.
  lease_owner     text,
  lease_until     timestamptz
);
CREATE INDEX IF NOT EXISTS stream_outbox_pending_idx
  ON stream_event_outbox(next_attempt_at) WHERE published_at IS NULL AND parked_at IS NULL;
CREATE INDEX IF NOT EXISTS stream_outbox_parked_idx
  ON stream_event_outbox(parked_at) WHERE parked_at IS NOT NULL;
-- Stodjer ordningskontrollen i claim-fragan: 'finns det en ALDRE opublicerad rad for samma
-- workspace?'. Utan indexet blir den en seq scan per kandidat.
CREATE INDEX IF NOT EXISTS stream_outbox_ordning_idx
  ON stream_event_outbox(workspace_id, id) WHERE published_at IS NULL;

-- Engångsbiljett för administrativ återöppning av ett stängt rum. Fail-closed är regeln: ett
-- stängt room_id öppnas ALDRIG automatiskt och det finns ingen karenstid. Skulle TikTok en dag
-- återanvända ett rum är det ett medvetet, auditerat beslut av en människa — inte en tidsgräns
-- som ingen mätt.
--
-- actor_user_id är ON DELETE SET NULL med flit: raderas användaren ska raden finnas kvar. En
-- audithistorik som försvinner med sin upphovsperson är ingen audithistorik.
CREATE TABLE IF NOT EXISTS stream_room_reopen (
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  room_id       text NOT NULL,
  actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  reason        text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  consumed_at   timestamptz,
  PRIMARY KEY (workspace_id, room_id, created_at)
);
-- HÖGST EN oanvänd biljett per (workspace, rum). Flera samtidiga hade varit osäkert på två sätt:
-- två administratörer som båda återöppnar samma rum ger två biljetter, varav den andra blir en
-- tyst extra öppning som ingen bad om — och konsumtionslogiken hade behövt välja vilken som
-- gäller, alltså en ordningsfråga till utan svar. Unikheten flyttar problemet dit det hör hemma:
-- den andra administratören får ett fel och ser att rummet redan är öppnat.
-- Partiell: FÖRBRUKADE biljetter får finnas hur många som helst, det är historiken.
CREATE UNIQUE INDEX IF NOT EXISTS stream_room_reopen_obrukad_idx
  ON stream_room_reopen(workspace_id, room_id) WHERE consumed_at IS NULL;

-- ============================================================================================
-- GÅVOIDENTITET · manuellt lärläge (docs/gavoidentitet-inlarning.md)
--
-- Regler som ska gälla EN bestämd gåva behöver ett stabilt giftId. Repots katalog saknar id helt.
--
-- RÄTTAT 2026-08-28: rummets katalog kräver INTE en betald Business-plan. Mätningen 2026-08-26
-- träffade signeringstjänsten, inte gåvorutten — frågad från en INLOGGAD session svarar
-- webcast/gift/list/ med 783 gåvor, alla med id, namn och bild. Se gavokatalog nedan.
--
-- Lärläget är därför inte längre produktens väg till identiteten, utan ett internt reservverktyg
-- för gåvor katalogen inte täcker. Gåvoeventen bär ändå redan giftId, giftName och giftImage
-- genom cleanEvent, och matar katalogen passivt.
--
-- rule_key är en STABIL TEKNISK STRÄNG ('heart_me'), aldrig den synliga texten. Gåvans
-- visningsnamn är regionaliserat och kan ändras av TikTok; en primärnyckel som byter värde med
-- språk är ingen primärnyckel. gift_name lagras separat, enbart för att Studio ska kunna visa
-- vad som är inlärt.
--
-- INGENTING OM AVSÄNDAREN LAGRAS. Inga användarnamn, inga id, inga räknare. Lärläget behöver
-- veta VILKEN gåva, aldrig VEM — och det som inte finns som kolumn kan inte fyllas i av misstag.
CREATE TABLE IF NOT EXISTS gift_rule_identity (
  workspace_id uuid        NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  rule_key     text        NOT NULL,
  gift_id      text        NOT NULL,
  gift_name    text        NOT NULL DEFAULT '',
  gift_image   text        NOT NULL DEFAULT '',
  bekraftad_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, rule_key)          -- EN rad per regel. Det här är ingen katalog.
);

-- Armeringen. Högst ett väntande lärläge per regel, med kort utgångstid: ett läge som ligger
-- armerat i timmar fångar förr eller senare fel gåva.
--
-- Fångsten skriver BARA hit. gift_rule_identity rörs inte förrän Bekräfta — människan i mitten är
-- bekräftelsen, inte en tröskel.
CREATE TABLE IF NOT EXISTS gift_learn_arm (
  workspace_id      uuid        NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  rule_key          text        NOT NULL,
  armerad_at        timestamptz NOT NULL DEFAULT now(),
  gar_ut_at         timestamptz NOT NULL,
  fangad_gift_id    text,
  fangad_gift_name  text,
  fangad_gift_image text,
  fangad_at         timestamptz,
  PRIMARY KEY (workspace_id, rule_key)
);

-- ============================================================================================
-- HEART ME GOAL · engangsliggare per person och sandning (docs/heart-me-goal-design.md)
--
-- Tva OLIKA skydd, latt att blanda ihop:
--   raw.duplicate / goal_event_apply  skyddar mot samma EVENT levererat flera ganger
--   den har raden                     skyddar mot att samma PERSON bidrar flera ganger
--
-- Nyckeln bar session_id, sa "samma person raknas igen nasta LIVE" faller ut gratis: en ny
-- sandning ger en ny session och darmed en tom nyckelrymd. Ingen stadrutin behovs — raderna
-- forsvinner med sessionen via ON DELETE CASCADE.
--
-- avsandarnyckel ar HMAC-SHA256(harledd nyckel, workspace + session + normaliserad identitet),
-- 64 hex-tecken. Se heart-me-goal.js. Namnet gar INTE att lasa ur den, och samma person far en helt
-- annan nyckel i nasta sandning — raderna ar alltsa inte lankbara over tid.
--
-- CHECK-VILLKORET AR SJALVA SKYDDET, inte en formalitet. Databasen vagrar ta emot nagot som inte ar
-- 64 hex-tecken, sa ett klartextnamn kan FYSISKT inte hamna i kolumnen aven om en framtida bugg
-- skickar dit ett. Ett prov skriver ett namn rakt mot tabellen och kraver att den sager nej.
--
-- Tabellen bar ingenting annat: inget visningsnamn, ingen avatar, inget giftId, ingen payload,
-- ingen tidsstampel. Raden forsvinner med sandningen via ON DELETE CASCADE.
--
-- INGEN MIGRATION BEHOVS. Tabellen har aldrig funnits i produktion — hela heart_me_bidrag kommer
-- med samma opublicerade PR som hashningen, sa det finns inga gamla klartextrader att konvertera.
-- Hade det funnits sadana hade CREATE TABLE IF NOT EXISTS inte rort dem, och en egen ALTER hade
-- kravts (samma falla som goal_runtime.metric ovan).
CREATE TABLE IF NOT EXISTS heart_me_bidrag (
  session_id      uuid NOT NULL REFERENCES stream_sessions(id) ON DELETE CASCADE,
  widget_id       text NOT NULL,
  avsandarnyckel  text NOT NULL CHECK (avsandarnyckel ~ '^[0-9a-f]{64}$'),
  PRIMARY KEY (session_id, widget_id, avsandarnyckel)
);

-- ============================================================================================
-- GÅVOKATALOGEN · gift_id -> namn och bild, GEMENSAM FÖR ALLA WORKSPACES
--
-- Varför den finns. Fram till 2026-08-28 kunde VYRA bara lära sig en gåva i taget, genom att någon
-- faktiskt skickade den. 783 gåvor en och en är ingen produkt.
--
-- KATALOGEN ÄR REN ETIKETTERING. Den avgör ALDRIG vad som får räknas mot ett mål — det gör
-- gavoregel nedan. Skillnaden är hela poängen: namn och bild är för människor, gift_id för
-- maskiner. 49 av 783 gåvonamn är dessutom dubbletter i TikToks EGEN katalog, så ett namn pekar
-- inte ens där alltid ut en unik gåva.
--
-- TVÅ KÄLLOR, OCH BÅDA BEHÖVS. TikToks lista är KONTEXTUELL: den svarar `is_full_gift_data: false`
-- och dess exklusiva sida är TOM utan rumskontext. Det finns alltså ingen fråga som ger "allt".
--   'katalog'  ett bulkanrop per rum — snabbt, men bara det rummet ser
--   'handelse' passivt från riktiga gåvoevent — långsamt, men täcker exklusiva gåvor ingen lista
--              räknar upp, och håller sig aktuell när TikTok släpper nya
-- Unionen över alla anslutna rum blir därför större än vad något enskilt konto kan se.
CREATE TABLE IF NOT EXISTS gavokatalog (
  gift_id     text        PRIMARY KEY,
  gift_name   text        NOT NULL DEFAULT '',
  gift_image  text        NOT NULL DEFAULT '',
  diamanter   integer     NOT NULL DEFAULT 0 CHECK (diamanter >= 0),
  kalla       text        NOT NULL CHECK (kalla IN ('katalog','handelse')),
  forsta_sedd timestamptz NOT NULL DEFAULT now(),
  senast_sedd timestamptz NOT NULL DEFAULT now()
);

-- REGIONEN BOR INTE HAR, och det ar en rattelse. #290 lade den forst som en kolumn pa den har
-- tabellen, men `gift_id` ar ensam primarnyckel — sa ON CONFLICT skrev over falten, och en
-- US-seedning raderade SE-observationen. En regional observation maste kunna bevaras separat.
-- Se gavoobservation nedan.

-- ---------------------------------------------------------------------------------------------
-- SEEDNINGAR. En bulkinlaggning av EN region, med fardigmarkering.
--
-- Utan den har tabellen hade ett databasfel vid post 400 av 783 lamnat 399 rader som ser exakt ut
-- som en komplett seedning — tyst och trovardigt fel. Hela bulken kor i EN transaktion och
-- markeras 'klar' i samma transaktion, sa en avbruten seedning lamnar varken rader eller markering.
--
-- MEN TRANSAKTIONEN RACKER INTE. Den bevisar bara att alla MOTTAGNA poster skrevs — aldrig att
-- hela den FORVANTADE katalogen togs emot. En trunkerad lista med 1 av 783 poster skrevs helt och
-- markerades klar. Darfor bar tabellen ocksa de FORVANTADE talen: 'klar' satts bara nar mottaget
-- och forvantat stammer exakt, och de forvantade talen kommer utifran — fran den uppmatta
-- preflighten — aldrig fran listan som ska bevisas komplett.
CREATE TABLE IF NOT EXISTS gavoseedning (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  region       text        NOT NULL CHECK (region ~ '^[A-Z]{2}$'),
  status       text        NOT NULL DEFAULT 'pagaende' CHECK (status IN ('pagaende','klar')),
  antal_poster integer     NOT NULL DEFAULT 0 CHECK (antal_poster >= 0),
  antal_unika  integer     NOT NULL DEFAULT 0 CHECK (antal_unika >= 0),
  -- Vad anroparen SA att den skulle leverera. Sparas sa att en fardigmarkering gar att granska i
  -- efterhand: "klar" utan de har talen ar bara ett pastaende.
  forv_poster  integer     NOT NULL DEFAULT 0 CHECK (forv_poster >= 0),
  forv_unika   integer     NOT NULL DEFAULT 0 CHECK (forv_unika >= 0),
  forv_utan_id integer     NOT NULL DEFAULT 0 CHECK (forv_utan_id >= 0),
  -- KONTRAKTETS MEDLEMSKAPSBEVIS. Kontrolltalen bevisar bara antal; digesten bevisar VILKA id.
  -- Sparas har sa att en fardigmarkering gar att granska i efterhand: vilket kontrakt godkandes,
  -- och nar var det uppmatt. Digesten ar inte reversibel och bar inga raa giftId.
  kontrakt_digest  text CHECK (kontrakt_digest IS NULL OR kontrakt_digest ~ '^[0-9a-f]{64}$'),
  kontrakt_matt_at text,
  startad_at   timestamptz NOT NULL DEFAULT now(),
  klar_at      timestamptz
);
CREATE INDEX IF NOT EXISTS gavoseedning_klar_idx
  ON gavoseedning(region, klar_at DESC) WHERE status = 'klar';

-- ---------------------------------------------------------------------------------------------
-- REGIONALA OBSERVATIONER. En rad per (gava, region) — VAR och NAR gavan setts.
--
-- gavokatalog sager vad gavan AR. Den har tabellen sager var den observerats, med EGEN kalla och
-- EGNA tider. Primarnyckeln (gift_id, region) ar hela poangen: SE och US ar tva rader, och ingen
-- av dem kan skriva over den andra.
--
-- ETT GAVOEVENT SKRIVER ALDRIG HAR. Ett event bar ingen region, sa det fyller bara den kanoniska
-- tabellen. `forsta_sedd` har betyder darfor verkligen "forst sedd i DEN HAR regionen" — inte
-- "forst sedd nagonstans", vilket var felet i #290.
CREATE TABLE IF NOT EXISTS gavoobservation (
  gift_id     text        NOT NULL REFERENCES gavokatalog(gift_id) ON DELETE CASCADE,
  region      text        NOT NULL CHECK (region ~ '^[A-Z]{2}$'),
  kalla       text        NOT NULL CHECK (kalla IN ('katalog','handelse')),
  seedning_id uuid        REFERENCES gavoseedning(id) ON DELETE SET NULL,
  -- NAMN, BILD OCH DIAMANTER BOR HAR OCKSA, och det ar inte dubbellagring for sakerhets skull.
  --
  -- UPPMATT 2026-08-29 i den riktiga katalogen: `is_global_gift` ar FALSKT for 266 av 783 gavor.
  -- TikTok sager alltsa sjalv att en tredjedel av katalogen inte ar global. Da far de har falten
  -- inte bo enbart pa den kanoniska raden, dar sista skrivningen vinner mellan regioner: en
  -- US-seedning hade tyst skrivit om vad SE ser.
  --
  -- Den kanoniska raden behalls som "senast sett nagonstans" for uppslag som inte bryr sig om
  -- region. Sanningen per region star har.
  gift_name   text        NOT NULL DEFAULT '',
  gift_image  text        NOT NULL DEFAULT '',
  diamanter   integer     NOT NULL DEFAULT 0 CHECK (diamanter >= 0),
  ar_global   boolean,    -- TikToks egen is_global_gift. NULL = uppgiften saknades.
  forsta_sedd timestamptz NOT NULL DEFAULT now(),
  senast_sedd timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (gift_id, region)
);
ALTER TABLE gavoobservation ADD COLUMN IF NOT EXISTS gift_name  text    NOT NULL DEFAULT '';
ALTER TABLE gavoobservation ADD COLUMN IF NOT EXISTS gift_image text    NOT NULL DEFAULT '';
ALTER TABLE gavoobservation ADD COLUMN IF NOT EXISTS diamanter  integer NOT NULL DEFAULT 0;
ALTER TABLE gavoobservation ADD COLUMN IF NOT EXISTS ar_global  boolean;
ALTER TABLE gavoseedning ADD COLUMN IF NOT EXISTS kontrakt_digest  text;
ALTER TABLE gavoseedning ADD COLUMN IF NOT EXISTS kontrakt_matt_at text;
CREATE INDEX IF NOT EXISTS gavoobservation_region_idx ON gavoobservation(region);

-- gavokatalog skapades i #289 utan region, och #290:s kolumn ar aldrig utrullad. Skulle nagon anda
-- ha kort en mellanversion mot en bestaende databas star kolumnen kvar och ar oanvand — den tas
-- bort har, sa att ingen kan tro att den betyder nagot.
ALTER TABLE gavokatalog DROP COLUMN IF EXISTS region;

-- RUMSLISTAN · NYA GÅVOR (server/gavokatalog.js noteraRumslista). Gåvobevakaren hämtar TikToks egen
-- gåvolista var sjätte timme. `ny` sätts bara för gåvor som dyker upp EFTER den första listan —
-- annars hade hela den första importen lyst NY. Tabellen nedan är både baslinjen och en logg.
ALTER TABLE gavokatalog ADD COLUMN IF NOT EXISTS ny boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS gavokatalog_rumslista (
  id     bigserial   PRIMARY KEY,
  at     timestamptz NOT NULL DEFAULT now(),
  poster integer     NOT NULL CHECK (poster >= 0),
  nya    integer     NOT NULL CHECK (nya >= 0)
);

-- GÅVOBILDERNA HOS OSS (server/gavobevakare.js speglaBilder). TikToks bildadresser kan bytas eller
-- försvinna; varje katalogbild laddas därför ner en gång och serveras från /api/gavor/bild/<id>.
-- ~6 kB per bild (uppmätt 2026-10-14, image/webp), så 770 gåvor är runt 5 MB — Postgres räcker och
-- kräver ingen objektlagring. `data` är NULL efter ett misslyckat försök; `forsok_at` styr omförsöket.
CREATE TABLE IF NOT EXISTS gavobild (
  gift_id   text        PRIMARY KEY REFERENCES gavokatalog(gift_id) ON DELETE CASCADE,
  kalla_url text        NOT NULL,
  typ       text,
  sha256    text,
  data      bytea,
  forsok_at timestamptz NOT NULL DEFAULT now()
);

-- INGET INDEX PÅ gift_name, med flit. Ett uttrycksindex på lower(gift_name) hade underhållits vid
-- VARJE skrivning på husets hetaste väg (varje gåva i varje rum), och det enda uppslag det kunde
-- betjäna är namn -> gift_id: precis det designen förbjuder, och som ett vaktprov fäller på.

-- ============================================================================================
-- GÅVOREGELN · rule_key -> verifierat gift_id, SERVERÄGD OCH GLOBAL
--
-- Tabellen som avgör vad som RÄKNAS. Liten med flit: en handplockad, verifierad bindning per
-- regel — inte en katalog.
--
-- SKILLNADEN MOT gift_rule_identity: den är PER WORKSPACE och fylls av lärläget, vilket betydde att
-- varje kund måste lära in Heart Me själv. Kundvänt lärläge är avvisat som produkt. Den här är
-- GLOBAL: en verifiering räcker för alla.
--
-- FLERA ID PER REGEL ÄR TILLÅTET. Samma gåva kan ha olika id i olika regioner eller appversioner.
-- Visar det sig ska regeln kunna bäras av flera verifierade id:n — aldrig av namnet.
--
-- bekraftelser räknar DISTINKTA KÄLLOR, inte händelser. Ett rum som skickar samma gåva hundra
-- gånger bekräftar ingenting; två olika kreatörer gör det.
CREATE TABLE IF NOT EXISTS gavoregel (
  rule_key      text        NOT NULL,
  gift_id       text        NOT NULL REFERENCES gavokatalog(gift_id) ON DELETE RESTRICT,
  status        text        NOT NULL DEFAULT 'kandidat' CHECK (status IN ('kandidat','verifierad','inaktiverad')),
  bekraftelser  integer     NOT NULL DEFAULT 0 CHECK (bekraftelser >= 0),
  noterat_at    timestamptz NOT NULL DEFAULT now(),
  verifierad_at timestamptz,
  PRIMARY KEY (rule_key, gift_id)
);
CREATE INDEX IF NOT EXISTS gavoregel_verifierad_idx
  ON gavoregel(rule_key) WHERE status = 'verifierad';

-- Distinkta källor bakom varje bekräftelse. Källan är HASHAD av samma skäl som
-- heart_me_bidrag.avsandarnyckel: vi behöver veta ATT två olika kreatörer sett gåvan, aldrig VILKA.
CREATE TABLE IF NOT EXISTS gavoregel_kalla (
  rule_key   text NOT NULL,
  gift_id    text NOT NULL,
  kallnyckel text NOT NULL CHECK (kallnyckel ~ '^[0-9a-f]{64}$'),
  sedd_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (rule_key, gift_id, kallnyckel),
  FOREIGN KEY (rule_key, gift_id) REFERENCES gavoregel(rule_key, gift_id) ON DELETE CASCADE
);

-- Vidgar status-villkoret additivt for en databas som redan hunnit skapa tabellen med den aldre
-- tvavardesmangden. CREATE TABLE IF NOT EXISTS ror inte en befintlig tabell — det ar husets
-- dyraste inlarda lardom, och 'inaktiverad' ar hela aterkallningsvagen.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'gavoregel'::regclass AND contype = 'c'
       AND pg_get_constraintdef(oid) LIKE '%kandidat%'
       AND pg_get_constraintdef(oid) NOT LIKE '%inaktiverad%'
  ) THEN
    EXECUTE (
      SELECT 'ALTER TABLE gavoregel DROP CONSTRAINT ' || quote_ident(conname)
        FROM pg_constraint
       WHERE conrelid = 'gavoregel'::regclass AND contype = 'c'
         AND pg_get_constraintdef(oid) LIKE '%kandidat%'
         AND pg_get_constraintdef(oid) NOT LIKE '%inaktiverad%'
       LIMIT 1);
    ALTER TABLE gavoregel
      ADD CONSTRAINT gavoregel_status_check
      CHECK (status IN ('kandidat','verifierad','inaktiverad'));
  END IF;
END $$;


-- PayPal ersatte Stripe 2026-09-07 (server/billing.js). Kolumnnamnen stripe_* behålls som arv och bär
-- leverantörens id:n; `provider` säger vilken. PayPal har inget kundobjekt, så billing_customers
-- finns kvar enbart för trial_started_at och får sakna stripe_customer_id.
ALTER TABLE billing_customers ALTER COLUMN stripe_customer_id DROP NOT NULL;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'stripe'
  CHECK(provider IN ('stripe','paypal'));
-- Beta 2026-10: provider='comp' = gratis Premium utan betalning i 30 dagar. Gällde först de 30 första
-- registrerade kontona, 2026-10-17--2026-11-08 varje nytt konto; nu ges den inte längre (registreringsrutten). ADD COLUMN IF NOT EXISTS ovan rör INTE CHECK:en när kolumnen
-- redan finns, så constrainten byts ut explicit. Idempotent (DROP IF EXISTS + ADD), och den nya
-- mängden är en övermängd av den gamla så alla befintliga rader passerar vid ADD.
ALTER TABLE subscriptions DROP CONSTRAINT IF EXISTS subscriptions_provider_check;
ALTER TABLE subscriptions ADD CONSTRAINT subscriptions_provider_check CHECK (provider IN ('stripe','paypal','comp'));
COMMENT ON COLUMN subscriptions.stripe_subscription_id IS 'Leverantörens abonnemangs-id (PayPal I-… eller Stripe sub_…); se kolumnen provider';
COMMENT ON COLUMN subscriptions.stripe_price_id IS 'Leverantörens plan-/pris-id (PayPal P-… eller Stripe price_…)';
COMMENT ON COLUMN billing_events.stripe_event_id IS 'Leverantörens händelse-id (PayPal WH-… eller Stripe evt_…)';


-- TIKTOK-VERIFIERING (2026-09-17). Fram till nu var tiktok_connections.tiktok_username FRITEXT:
-- den som skrev in en annan kreatoers handtag fick bryggan startad mot DERAS saendning, och
-- stream-stats.js boerjade spara deras publiks viewer_id, display_name och avatar_url i ett
-- fraemmande workspace. Kolumnerna nedan baer beviset paa att handtaget aer kontots eget.
-- verifierad_at aer NULL foer varje rad som kom in via fritextvaegen; den vaegen finns kvar bakom
-- flaggan VYRA_TIKTOK_VERIFIERING_KRAVS tills alla kunder gaatt oever.
ALTER TABLE tiktok_connections ADD COLUMN IF NOT EXISTS verifierad_at timestamptz;
ALTER TABLE tiktok_connections ADD COLUMN IF NOT EXISTS tiktok_open_id text;
ALTER TABLE tiktok_connections ADD COLUMN IF NOT EXISTS tiktok_union_id text;
ALTER TABLE tiktok_connections ADD COLUMN IF NOT EXISTS visningsnamn text;
ALTER TABLE tiktok_connections ADD COLUMN IF NOT EXISTS avatar_url text;
COMMENT ON COLUMN tiktok_connections.verifierad_at IS 'Naer TikTok sjaelvt intygade handtaget; NULL = ovverifierad fritext';
COMMENT ON COLUMN tiktok_connections.tiktok_open_id IS 'TikToks stabila konto-id; handtagslaaset haenger i den, inte i namnet';

-- HANDTAGSLAASET. Ett verifierat handtag binds vid kontot som knoet det, saa naesta person som
-- verifierar sig inte kan ta oever samma handtag i sitt eget workspace. Nyckeln aer handtaget och
-- vaerdet aer open_id: ett handtag kan bytas hos TikTok, men open_id foeljer kontot.
CREATE TABLE IF NOT EXISTS tiktok_handtagslas (
  handtag     text PRIMARY KEY,
  open_id     text NOT NULL,
  knuten_at   timestamptz NOT NULL DEFAULT now(),
  senast_sedd timestamptz NOT NULL DEFAULT now()
);

-- PAAGAAENDE VERIFIERINGSVARV. state och PKCE-verifieraren maaste oeverleva mellan tvaa HTTP-anrop
-- som kan traeffa OLIKA Railway-instanser — minnet delas inte, saa ett varv som sparades i en
-- process hade fallit varannan gaang. Verifieraren krypteras med token-vault.js: laecker tabellen
-- ska den inte raecka foer att slutfoera naagon annans varv.
-- state baer BAADE workspace och anvaendare, saa callbacken kan kraeva att samma inloggade person
-- avslutar varvet som startade det. Utan den bindningen gaar det att lura en inloggad anvaendare
-- att slutfoera naagon annans varv, och kopplingen hamnar i fel workspace.
CREATE TABLE IF NOT EXISTS tiktok_verifieringsforsok (
  state              text PRIMARY KEY,
  workspace_id       uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id            uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kodverifierare_enc text NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  expires_at         timestamptz NOT NULL,
  used_at            timestamptz
);
CREATE INDEX IF NOT EXISTS tiktok_verifieringsforsok_stad_idx ON tiktok_verifieringsforsok (expires_at);


-- "ANSLUT NU" (2026-09-18). Servern och tiktok-bridge/connection-manager.js ar TVA OLIKA
-- Railway-tjanster och pratar bara via den har tabellen. Knappen satter darfor en tidsstampel;
-- managern ser den pa sin nasta tick (15 s) och startar om just den bryggan.
--
-- VARFOR: bridge.js ger aldrig upp mot ett konto som inte sander, men den forsoker bara var 60:e
-- sekund efter ett tag. Uppmatt 2026-09-18 blir vantevardet vid sandningsstart ~30 s och varsta
-- fallet 72 s. En omstart av processen nollstaller raknaren, sa nasta forsok sker efter en sekund.
--
-- Tidsstampeln NOLLAS ALDRIG. Managern jamfor den mot bryggans startedAt, och det ar jamforelsen
-- som gor den till en engangshandelse. En stad-skrivning hade varit en andra sanning om samma sak.
ALTER TABLE tiktok_connections ADD COLUMN IF NOT EXISTS omstart_begard_at timestamptz;
COMMENT ON COLUMN tiktok_connections.omstart_begard_at IS 'Nar sandaren senast bad om omedelbar anslutning; jamfors mot bryggans starttid';


-- POANGMOTORN (server/points-runtime.js). Serversidan av window.VyraPoints (action-runtime.js) och
-- dess getLevel() — den ledgern lever i en flikens localStorage, oskyddad mot dubbletter och inte
-- knuten till nagot workspace. De tre tabellerna nedan foljer EXAKT samma monster som
-- goal_runtime/goal_event_apply: en per-workspace installningsrad, en idempotensrad per applicerat
-- event, och en ledger-rad per (workspace, tittare).

-- Per-workspace installning for hur snabbt en tittare tjanar poang. Faltnamnen speglar
-- action-runtime.js/points-system.js DEFAULTS (perCoin, perShare, perLike, subscriberBonus,
-- levelBasePoints, levelMultiplier) i snake_case, plus tva nya: per_follow och per_comment, for de
-- eventtyper VyraPoints aldrig hade en satsbar takt for. Saknas raden anvands
-- points-runtime.js:DEFAULT_SETTINGS — tabellen behover ALDRIG en rad for att motorn ska fungera.
CREATE TABLE IF NOT EXISTS points_settings (
  workspace_id       uuid    PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
  per_coin           numeric(12,4) NOT NULL DEFAULT 1,
  per_share          numeric(12,4) NOT NULL DEFAULT 50,
  per_like           numeric(12,4) NOT NULL DEFAULT 0.1,
  per_follow         numeric(12,4) NOT NULL DEFAULT 100,
  per_comment        numeric(12,4) NOT NULL DEFAULT 0,
  subscriber_bonus   numeric(8,4)  NOT NULL DEFAULT 1 CHECK (subscriber_bonus >= 1),
  level_base_points  numeric(12,4) NOT NULL DEFAULT 100 CHECK (level_base_points >= 1),
  level_multiplier   numeric(8,4)  NOT NULL DEFAULT 1.2 CHECK (level_multiplier >= 1),
  updated_at         timestamptz   NOT NULL DEFAULT now()
);

-- Samma form som goal_event_apply, byte namn: en rad per (workspace, event.id) som redan gett poang.
-- FK:t kaskaderar av samma skal goal_event_apply gor det — det hoegsta-volymvarda bordet i systemet
-- far inte lamna kvar foeraeldraloesa rader efter ett raderat workspace.
CREATE TABLE IF NOT EXISTS points_event_apply (
  workspace_id uuid        NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  event_id     text        NOT NULL,
  applied_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, event_id)
) WITH (fillfactor = 90);
-- BRIN, inte B-tree: skrivs i applied_at-ordning, precis som goal_event_apply_sweep_brin.
CREATE INDEX IF NOT EXISTS points_event_apply_sweep_brin ON points_event_apply USING brin (applied_at);

-- En rad per tittare och arbetsyta. `points` ar det spenderbara saldot, `earned` ar den livstida
-- summan nivaer raknas fran — samma tvadelning som VyraPoints.points/earned i action-runtime.js.
-- Motorn har idag ingen spend/refund-vag (utanfor scope: se anropsstallet), sa de tva vaxer
-- tillsammans, men star som egna kolumner sa en framtida spend kan dra ner `points` utan att rora
-- den livstida summan — exakt samma distinktion som raknaSomIntjanat redan gor klientsidan.
CREATE TABLE IF NOT EXISTS points_ledger (
  workspace_id uuid          NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  viewer_id    text          NOT NULL,
  points       numeric(20,4) NOT NULL DEFAULT 0 CHECK (points >= 0),
  earned       numeric(20,4) NOT NULL DEFAULT 0 CHECK (earned >= 0),
  updated_at   timestamptz   NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, viewer_id)
);
CREATE INDEX IF NOT EXISTS points_ledger_leaderboard_idx ON points_ledger (workspace_id, points DESC);

-- STREAM DECK, MOLNVÄGEN. Pluginet (streamdeck-plugin/) postar i första hand till VYRA Desktop;
-- utan Desktop faller det tillbaka på POST /api/streamdeck/events med en enhetstoken. Token byts
-- fram EN gång mot en kort parkopplingskod streamern genererar i studion. Samma hash-bara-mönster
-- som overlay_access_tokens: varken koden eller token lagras i klartext, så tabellen kan inte läcka
-- en giltig nyckel. Se server/streamdeck.js.
CREATE TABLE IF NOT EXISTS streamdeck_pairings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  code_hash text NOT NULL UNIQUE,
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  device_id uuid
);
CREATE INDEX IF NOT EXISTS streamdeck_pairings_workspace_idx ON streamdeck_pairings(workspace_id,created_at DESC);

CREATE TABLE IF NOT EXISTS streamdeck_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  label text NOT NULL DEFAULT 'Stream Deck',
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz,
  revoked_at timestamptz
);
CREATE INDEX IF NOT EXISTS streamdeck_devices_workspace_idx ON streamdeck_devices(workspace_id,created_at DESC);
CREATE INDEX IF NOT EXISTS streamdeck_devices_active_token_idx ON streamdeck_devices(token_hash) WHERE revoked_at IS NULL;

-- ================================================================================================
-- GÅVOR PER SÄNDNING (server/kampanj-gavor.js, 2026-11-21). Serverns räkning av varje gåva per
-- gåvo-id under aktuell LIVE. Gift Campaign visar talet; förut räknade varje sida för sig, och den
-- som sparade layouten skrev över de andras. En rad per (workspace, sändning, gåva): litet, och
-- gamla sändningars rader städas efter sju dagar (kampanj-gavor.js sweepOld).
CREATE TABLE IF NOT EXISTS session_gift_counts (
  workspace_id uuid        NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  session_id   uuid        NOT NULL,
  gift_id      text        NOT NULL,
  antal        bigint      NOT NULL DEFAULT 0 CHECK (antal >= 0),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, session_id, gift_id)
);
CREATE INDEX IF NOT EXISTS session_gift_counts_gamla_idx ON session_gift_counts (updated_at);

-- Samma form som goal_event_apply och points_event_apply: en rad per (workspace, event.id) som
-- redan räknats. SVEPS efter 48 timmar (goal-runtime.js SWEEP_SQL_BY_TABLE) — points_event_apply
-- fick aldrig sitt svep och fyllde produktionens disk 2026-11-20.
CREATE TABLE IF NOT EXISTS session_gift_apply (
  workspace_id uuid        NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  event_id     text        NOT NULL,
  applied_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, event_id)
) WITH (fillfactor = 90);
CREATE INDEX IF NOT EXISTS session_gift_apply_sweep_brin ON session_gift_apply USING brin (applied_at);

-- Egna kopior av givarnas profilbilder (server/profilbilder.js). TikToks bildlänkar slutar gälla efter
-- några dagar; utan kopian visade topplistan "sedan start" en tom ruta för varje givare som inte
-- varit med på ett tag. En rad per TikTok-användare, oavsett arbetsyta: bilden är densamma.
CREATE TABLE IF NOT EXISTS profilbilder (
  viewer_id text        PRIMARY KEY,
  bild      bytea       NOT NULL,
  mime      text        NOT NULL,
  hamtad    timestamptz NOT NULL DEFAULT now()
);

-- SUPPORTÅTKOMST (David 2026-12-18). Kunden ger VYRA-support rätt att rätta sin layout i 24 timmar
-- och kan ta tillbaka den när som helst. Utan en aktiv rad här kan en plattformsadmin bara TITTA på
-- layouten (Visa layout i Driftcentralen), aldrig ändra den. Raderna sparas som historik; varje
-- ändring supporten gör står i audit_log med samma workspace_id.
CREATE TABLE IF NOT EXISTS support_access (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid        NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  granted_by   uuid        REFERENCES users(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,
  revoked_at   timestamptz
);
CREATE INDEX IF NOT EXISTS support_access_aktiv_idx ON support_access(workspace_id,expires_at DESC) WHERE revoked_at IS NULL;
