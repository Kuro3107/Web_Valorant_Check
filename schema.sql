create table if not exists valo_alerts(id integer primary key check(id=1), wishlist text[] not null, sent_day integer);
alter table valo_alerts enable row level security;
