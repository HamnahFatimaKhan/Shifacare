drop table if exists change_logs, chat_messages, appointments, doctors, users cascade;
create table users(id serial primary key, email text unique not null, name text not null, role text not null, pw text not null);
create table doctors(id serial primary key, name text not null, speciality text not null, days int[] not null, open_h int not null, close_h int not null);
create table appointments(id serial primary key, patient_id int not null references users(id), doctor_id int not null references doctors(id),
  d text not null, t text not null, status text not null default 'BOOKED', reason text, created_at timestamptz default now());
-- Database-level double-booking guard: one BOOKED row per doctor/day/time, even for simultaneous confirms.
create unique index uniq_booked_slot on appointments(doctor_id, d, t) where status = 'BOOKED';
create table chat_messages(id serial primary key, user_id int not null references users(id), role text not null, content text not null, meta jsonb, created_at timestamptz default now());
create table change_logs(id serial primary key, appointment_id int, action text, old_d text, old_t text, new_d text, new_t text, by_name text, at timestamptz default now());
