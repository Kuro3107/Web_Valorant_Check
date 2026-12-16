create table if not exists valo_alerts(id integer primary key check(id=1), wishlist text[] not null, sent_day integer);
alter table valo_alerts enable row level security;

-- Group mode. Server-side connections only.
create table if not exists valo_profiles (
 guild text not null, member_id text not null, label text not null,
 wishlist text[] not null default '{}',
 daily boolean not null default false, alerts boolean not null default false,
 sent_day integer, primary key(guild, member_id, label)
);
alter table valo_profiles enable row level security;
revoke all on valo_profiles from public;
