create table videos (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) not null,
  drive_id text not null,
  status text check (status in ('pending', 'processing', 'published', 'failed')),
  metadata_json jsonb,
  publish_links jsonb,
  created_at timestamptz default now()
);

-- Optional: Enable RLS and add policies
alter table videos enable row level security;

create policy "Users can manage their own videos" on videos
  for all using (auth.uid() = user_id);

create table integrations (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) not null,
  provider text not null, -- 'google' or 'facebook'
  access_token text,
  refresh_token text,
  expires_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique(user_id, provider)
);

alter table integrations enable row level security;

create policy "Users can view and update their own integrations" on integrations
  for all using (auth.uid() = user_id);

