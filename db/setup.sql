drop table if exists change_logs, chat_messages, appointments, doctors, users cascade;
create table users(id serial primary key, email text unique not null, name text not null, role text not null, pw text not null);
create table doctors(id serial primary key, name text not null, speciality text not null, days int[] not null, open_h int not null, close_h int not null);
create table appointments(id serial primary key, patient_id int not null references users(id), doctor_id int not null references doctors(id),
  d text not null, t text not null, status text not null default 'BOOKED', reason text, created_at timestamptz default now());
-- Database-level double-booking guard: one BOOKED row per doctor/day/time, even for simultaneous confirms.
create unique index uniq_booked_slot on appointments(doctor_id, d, t) where status = 'BOOKED';
create table chat_messages(id serial primary key, user_id int not null references users(id), role text not null, content text not null, meta jsonb, created_at timestamptz default now());
create table change_logs(id serial primary key, appointment_id int, action text, old_d text, old_t text, new_d text, new_t text, by_name text, at timestamptz default now());

insert into users(email,name,role,pw) values
('reception@shifacare.example','Reception Desk','reception','c7e400acd0145727:7067e2d2bbb7f7b6d861602e96d7d43b7d836501aa04f94d91d8b395d981f660'),
('bilal@shifacare.example','Bilal Hassan','patient','b10dcba538351bce:fcbc7157b37fad5af0273a1274605381129c867a0b49ef35ab56d4cf1ca07d72'),
('usama@shifacare.example','Usama Tariq','patient','ecff0335b748fbc5:bb2776853b870896d78bd0924b01a0e18fdc027d4c30e74e23720378b664985f'),
('rabia@shifacare.example','Rabia Anwar','patient','08679afb71cac9d2:56ead863e3f647715dd9310feb8f4e39c1e9497ae2a896d0fb75b6f8adc514cf'),
('hira@shifacare.example','Hira Siddiqui','patient','a72d3732985be8b5:2e1a6a6dacb8a0713091f2077ac6eecc88dca3b1bb834ea79f4df222a35e7779');
insert into doctors(name,speciality,days,open_h,close_h) values
('Dr. Nadia Rehman','General Physician','{1,2,3,4,5}',10,13),
('Dr. Kashif Mir','Dentist','{1,3,5}',15,18),
('Dr. Amna Farooq','Paediatrician (children)','{2,4}',11,14);
insert into appointments(patient_id,doctor_id,d,t,reason)
select u.id,dr.id,v.d,v.t,v.r from (values
('bilal@shifacare.example','Nadia','2026-12-17','11:00','Consultation'),
('usama@shifacare.example','Kashif','2026-12-16','16:00','Dental check-up'),
('rabia@shifacare.example','Amna','2026-12-17','11:00','For her child')) v(e,n,d,t,r)
join users u on u.email=v.e join doctors dr on dr.name like '%'||v.n||'%';
