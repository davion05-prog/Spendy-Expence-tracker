create table public.profiles(user_id uuid primary key references auth.users on delete cascade, display_name text);
create table public.categories(user_id uuid references auth.users on delete cascade, name text not null, primary key(user_id,name));
do $$
declare t text;
begin
 foreach t in array array['transactions','budgets','savings_goals','recurring'] loop
 execute format('create table public.%I(id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users on delete cascade, name text not null check(length(trim(name)) between 1 and 120), category text not null, amount numeric(15,2) not null check(amount>0), day date not null, kind text not null check(kind in (''income'',''expense'')), saved numeric(15,2) not null default 0 check(saved>=0), foreign key(user_id,category) references public.categories(user_id,name))',t);
 execute format('create index on public.%I(user_id,day)',t);
 end loop;
 foreach t in array array['profiles','categories','transactions','budgets','savings_goals','recurring'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert,update,delete on public.%I to authenticated',t);
 execute format('create policy owner_access on public.%I for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()))',t);
 end loop;
end $$;
create unique index monthly_budget on public.budgets(user_id,category,day);
alter table public.budgets add check(extract(day from day)=1);
alter table public.recurring add check(saved between 1 and 31 and saved=trunc(saved));
create function public.initialize_spendy_user() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles values(new.id,split_part(new.email,'@',1));
 insert into public.categories select new.id,unnest(array['Food & dining','Transport','Shopping','Bills & utilities','Health','Entertainment','Housing','Salary','Freelance','Other']);
 return new;
end $$;
revoke all on function public.initialize_spendy_user() from public,anon,authenticated;
create trigger initialize_spendy after insert on auth.users for each row execute function public.initialize_spendy_user();
create function public.post_due_expenses() returns void language plpgsql security invoker set search_path='' as $$
declare r public.recurring; first_day date;
begin
 for r in select * from public.recurring where user_id=auth.uid() and day<=(now() at time zone 'Africa/Nairobi')::date for update loop
 while r.day<=(now() at time zone 'Africa/Nairobi')::date loop
 insert into public.transactions(user_id,name,category,amount,day,kind) values(r.user_id,r.name,r.category,r.amount,r.day,'expense');
 first_day:=(date_trunc('month',r.day)+interval '1 month')::date;
 r.day:=least(first_day+r.saved::int-1,(first_day+interval '1 month -1 day')::date);
 end loop;
 update public.recurring set day=r.day where id=r.id;
 end loop;
end $$;
revoke all on function public.post_due_expenses() from public,anon;
grant execute on function public.post_due_expenses() to authenticated;
