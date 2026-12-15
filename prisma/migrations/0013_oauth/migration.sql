-- 0013 OAuth for the MCP door (C8, Q128): another AI app (Claude, ChatGPT, an MCP client) signs a member in with OAuth 2
-- (authorization code + PKCE S256), so no one pastes a long-lived key into it. A client registers itself (RFC 7591) with its
-- redirect addresses; the member consents on the app's own page (read, or read and write); the app gets a short access
-- token and a refresh token that is rotated on every use. Only SHA-256 hashes of codes and tokens are kept, never the values.
-- Server role only (RLS on, no policies), like the API keys.

create table public.oauth_clients (
  client_id     uuid primary key default gen_random_uuid(),
  name          text not null check (length(name) between 1 and 80),
  redirect_uris text[] not null check (cardinality(redirect_uris) between 1 and 5),
  created_at    timestamptz not null default now()
);

-- One authorization code: single use, five minutes, bound to the client, the redirect address and the PKCE challenge.
create table public.oauth_codes (
  code_hash      text primary key,
  client_id      uuid not null references public.oauth_clients (client_id) on delete cascade,
  user_id        uuid not null references public.users (id) on delete cascade,
  redirect_uri   text not null,
  code_challenge text not null,
  scope          text not null,
  resource       text not null,
  expires_at     timestamptz not null,
  used_at        timestamptz
);
create index oauth_codes_expires_idx on public.oauth_codes (expires_at);

-- A grant: one access token and its refresh token. `family` is the code that started it: a refresh token used twice, or a
-- code used twice, revokes the whole family (the token was stolen or replayed).
create table public.oauth_tokens (
  id                 uuid primary key default gen_random_uuid(),
  family             text not null,
  client_id          uuid not null references public.oauth_clients (client_id) on delete cascade,
  user_id            uuid not null references public.users (id) on delete cascade,
  access_hash        text not null unique,
  refresh_hash       text not null unique,
  scope              text not null,
  resource           text not null,
  access_expires_at  timestamptz not null,
  refresh_expires_at timestamptz not null,
  created_at         timestamptz not null default now(),
  last_used_at       timestamptz,
  rotated_at         timestamptz,
  revoked_at         timestamptz
);
create index oauth_tokens_family_idx on public.oauth_tokens (family);
create index oauth_tokens_user_idx on public.oauth_tokens (user_id);

alter table public.oauth_clients enable row level security;
alter table public.oauth_codes enable row level security;
alter table public.oauth_tokens enable row level security;
