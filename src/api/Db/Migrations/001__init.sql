-- 001__init.sql — full initial schema (design doc §3).
-- Money as integer cents; timestamps timestamptz UTC. Never edit an applied migration.

CREATE EXTENSION IF NOT EXISTS citext;

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         citext UNIQUE NOT NULL,
  name          text,
  role          text NOT NULL DEFAULT 'student'
                CHECK (role IN ('student','admin')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_login_at timestamptz
);

CREATE TABLE auth_identities (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider    text NOT NULL,
  provider_id text NOT NULL,
  UNIQUE (provider, provider_id)
);
CREATE INDEX ON auth_identities (user_id);

CREATE TABLE magic_link_tokens (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email       citext NOT NULL,
  token_hash  text NOT NULL,
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON magic_link_tokens (token_hash);

CREATE TABLE sessions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);
CREATE INDEX ON sessions (user_id);

CREATE TABLE courses (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug             text UNIQUE NOT NULL,
  title            text NOT NULL,
  summary          text NOT NULL,
  description      text NOT NULL,
  level            text NOT NULL CHECK (level IN ('beginner','intermediate','advanced')),
  price_cents      integer NOT NULL CHECK (price_cents >= 0),
  currency         text NOT NULL DEFAULT 'AUD',
  stripe_price_id  text,
  published         boolean NOT NULL DEFAULT false,
  sort_order       integer NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE lessons (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id        uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title            text NOT NULL,
  position         integer NOT NULL,
  stream_asset_id  text,
  duration_seconds integer,
  is_published     boolean NOT NULL DEFAULT false,
  UNIQUE (course_id, position) DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE orders (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                  uuid NOT NULL REFERENCES users(id),
  course_id                uuid NOT NULL REFERENCES courses(id),
  stripe_payment_intent_id text UNIQUE NOT NULL,
  stripe_checkout_session_id text UNIQUE NOT NULL,
  amount_cents             integer NOT NULL,
  currency                 text NOT NULL DEFAULT 'AUD',
  status                   text NOT NULL,
  created_at               timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON orders (user_id, course_id);

CREATE TABLE webhook_events (
  stripe_event_id text PRIMARY KEY,
  event_type      text NOT NULL,
  processed_at    timestamptz NOT NULL DEFAULT now()
);