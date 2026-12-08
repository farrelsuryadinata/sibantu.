create type public.app_role as enum ('admin','petugas','masyarakat');
create type public.status_pengajuan as enum ('menunggu_verifikasi','sedang_diproses','disetujui','ditolak','disalurkan');

-- updated_at helper
create or replace function public.set_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;

-- profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nama_lengkap text not null default '',
  email text,
  nik text,
  no_hp text,
  alamat text,
  rt_rw text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.profiles to authenticated;
grant update (nama_lengkap, nik, no_hp, alamat, rt_rw) on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();

-- roles
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  role public.app_role not null default 'masyarakat',
  created_at timestamptz not null default now()
);
grant select, update on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create policy "Lihat profil sendiri" on public.profiles for select to authenticated using (id = auth.uid());
create policy "Admin dan petugas lihat semua profil" on public.profiles for select to authenticated
  using (public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'petugas'));
create policy "Ubah profil sendiri" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "Lihat peran sendiri" on public.user_roles for select to authenticated using (user_id = auth.uid());
create policy "Admin lihat semua peran" on public.user_roles for select to authenticated using (public.has_role(auth.uid(),'admin'));
create policy "Admin ubah peran" on public.user_roles for update to authenticated
  using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- new user -> profile + default role
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nama_lengkap, email)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'nama_lengkap',''), nullif(new.raw_user_meta_data->>'full_name',''), nullif(new.raw_user_meta_data->>'name',''), split_part(coalesce(new.email,''),'@',1)),
    new.email
  ) on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'masyarakat') on conflict (user_id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- jenis bantuan
create table public.jenis_bantuan (
  id uuid primary key default gen_random_uuid(),
  nama text not null,
  kategori text not null default 'Umum',
  deskripsi text not null default '',
  syarat text not null default '',
  nominal numeric(14,0) not null default 0,
  kuota integer not null default 0,
  periode text not null default '',
  aktif boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.jenis_bantuan to anon;
grant select, insert, update, delete on public.jenis_bantuan to authenticated;
grant all on public.jenis_bantuan to service_role;
alter table public.jenis_bantuan enable row level security;
create trigger jenis_bantuan_updated_at before update on public.jenis_bantuan for each row execute function public.set_updated_at();
create policy "Publik lihat bantuan aktif" on public.jenis_bantuan for select to anon using (aktif);
create policy "Pengguna lihat semua bantuan" on public.jenis_bantuan for select to authenticated using (true);
create policy "Admin tambah bantuan" on public.jenis_bantuan for insert to authenticated with check (public.has_role(auth.uid(),'admin'));
create policy "Admin ubah bantuan" on public.jenis_bantuan for update to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create policy "Admin hapus bantuan" on public.jenis_bantuan for delete to authenticated using (public.has_role(auth.uid(),'admin'));

-- pengajuan
create sequence public.pengajuan_nomor_seq;
grant usage on sequence public.pengajuan_nomor_seq to authenticated, service_role;

create table public.pengajuan_bantuan (
  id uuid primary key default gen_random_uuid(),
  nomor text unique,
  user_id uuid,
  jenis_bantuan_id uuid not null references public.jenis_bantuan(id) on delete restrict,
  nama_pemohon text not null,
  nik text not null,
  no_kk text not null default '',
  alamat text not null,
  rt_rw text not null default '',
  no_hp text not null default '',
  pekerjaan text not null default '',
  penghasilan numeric(14,0) not null default 0,
  jumlah_tanggungan integer not null default 0,
  alasan text not null default '',
  status public.status_pengajuan not null default 'menunggu_verifikasi',
  catatan_petugas text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index pengajuan_user_idx on public.pengajuan_bantuan(user_id);
grant select, insert, update, delete on public.pengajuan_bantuan to authenticated;
grant all on public.pengajuan_bantuan to service_role;
alter table public.pengajuan_bantuan enable row level security;
create trigger pengajuan_updated_at before update on public.pengajuan_bantuan for each row execute function public.set_updated_at();

create or replace function public.set_nomor_pengajuan() returns trigger language plpgsql set search_path = public as $$
begin
  if new.nomor is null then
    new.nomor := 'PB-' || to_char(coalesce(new.created_at, now()), 'YYYY') || '-' || lpad(nextval('public.pengajuan_nomor_seq')::text, 4, '0');
  end if;
  return new;
end $$;
create trigger pengajuan_nomor before insert on public.pengajuan_bantuan for each row execute function public.set_nomor_pengajuan();

create policy "Warga lihat pengajuan sendiri" on public.pengajuan_bantuan for select to authenticated using (user_id = auth.uid());
create policy "Admin dan petugas lihat semua pengajuan" on public.pengajuan_bantuan for select to authenticated
  using (public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'petugas'));
create policy "Warga buat pengajuan sendiri" on public.pengajuan_bantuan for insert to authenticated
  with check (user_id = auth.uid() and status = 'menunggu_verifikasi' and catatan_petugas is null);
create policy "Admin buat pengajuan" on public.pengajuan_bantuan for insert to authenticated with check (public.has_role(auth.uid(),'admin'));
create policy "Admin ubah pengajuan" on public.pengajuan_bantuan for update to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create policy "Admin hapus pengajuan" on public.pengajuan_bantuan for delete to authenticated using (public.has_role(auth.uid(),'admin'));

-- penerima
create table public.penerima_bantuan (
  id uuid primary key default gen_random_uuid(),
  pengajuan_id uuid unique references public.pengajuan_bantuan(id) on delete set null,
  jenis_bantuan_id uuid not null references public.jenis_bantuan(id) on delete restrict,
  nama text not null,
  nik text not null default '',
  alamat text not null default '',
  rt_rw text not null default '',
  nominal numeric(14,0) not null default 0,
  status_penyaluran text not null default 'belum' check (status_penyaluran in ('belum','sudah')),
  tanggal_penyaluran date,
  keterangan text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.penerima_bantuan to authenticated;
grant all on public.penerima_bantuan to service_role;
alter table public.penerima_bantuan enable row level security;
create trigger penerima_updated_at before update on public.penerima_bantuan for each row execute function public.set_updated_at();
create policy "Admin dan petugas lihat penerima" on public.penerima_bantuan for select to authenticated
  using (public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'petugas'));
create policy "Admin tambah penerima" on public.penerima_bantuan for insert to authenticated with check (public.has_role(auth.uid(),'admin'));
create policy "Admin ubah penerima" on public.penerima_bantuan for update to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create policy "Admin hapus penerima" on public.penerima_bantuan for delete to authenticated using (public.has_role(auth.uid(),'admin'));

-- riwayat verifikasi
create table public.riwayat_verifikasi (
  id uuid primary key default gen_random_uuid(),
  pengajuan_id uuid not null references public.pengajuan_bantuan(id) on delete cascade,
  petugas_id uuid,
  nama_petugas text not null default '',
  status_lama public.status_pengajuan,
  status_baru public.status_pengajuan not null,
  catatan text,
  created_at timestamptz not null default now()
);
create index riwayat_pengajuan_idx on public.riwayat_verifikasi(pengajuan_id);
grant select on public.riwayat_verifikasi to authenticated;
grant all on public.riwayat_verifikasi to service_role;
alter table public.riwayat_verifikasi enable row level security;
create policy "Admin dan petugas lihat riwayat" on public.riwayat_verifikasi for select to authenticated
  using (public.has_role(auth.uid(),'admin') or public.has_role(auth.uid(),'petugas'));
create policy "Warga lihat riwayat pengajuan sendiri" on public.riwayat_verifikasi for select to authenticated
  using (exists (select 1 from public.pengajuan_bantuan p where p.id = pengajuan_id and p.user_id = auth.uid()));

-- status change (admin: any status; petugas: only verification outcomes on undecided requests)
create or replace function public.ubah_status_pengajuan(_pengajuan_id uuid, _status public.status_pengajuan, _catatan text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _is_admin boolean;
  _p public.pengajuan_bantuan%rowtype;
  _nama text;
  _nominal numeric;
  _cat text := nullif(trim(coalesce(_catatan,'')), '');
begin
  if _uid is null then raise exception 'Anda harus masuk terlebih dahulu'; end if;
  _is_admin := public.has_role(_uid,'admin');
  if not (_is_admin or public.has_role(_uid,'petugas')) then
    raise exception 'Anda tidak memiliki hak akses untuk mengubah status';
  end if;
  if _cat is not null and length(_cat) > 1000 then raise exception 'Catatan maksimal 1000 karakter'; end if;
  select * into _p from public.pengajuan_bantuan where id = _pengajuan_id for update;
  if not found then raise exception 'Pengajuan tidak ditemukan'; end if;
  if not _is_admin then
    if _p.status not in ('menunggu_verifikasi','sedang_diproses') or _status not in ('sedang_diproses','ditolak') then
      raise exception 'Petugas hanya dapat memberi status Sedang Diproses atau Ditolak pada pengajuan yang belum diputuskan';
    end if;
  end if;
  update public.pengajuan_bantuan set status = _status, catatan_petugas = coalesce(_cat, catatan_petugas) where id = _pengajuan_id;
  select nama_lengkap into _nama from public.profiles where id = _uid;
  insert into public.riwayat_verifikasi (pengajuan_id, petugas_id, nama_petugas, status_lama, status_baru, catatan)
  values (_pengajuan_id, _uid, coalesce(_nama,''), _p.status, _status, _cat);
  if _status in ('disetujui','disalurkan') then
    select nominal into _nominal from public.jenis_bantuan where id = _p.jenis_bantuan_id;
    insert into public.penerima_bantuan (pengajuan_id, jenis_bantuan_id, nama, nik, alamat, rt_rw, nominal, status_penyaluran, tanggal_penyaluran)
    values (_pengajuan_id, _p.jenis_bantuan_id, _p.nama_pemohon, _p.nik, _p.alamat, _p.rt_rw, coalesce(_nominal,0),
            case when _status = 'disalurkan' then 'sudah' else 'belum' end,
            case when _status = 'disalurkan' then current_date end)
    on conflict (pengajuan_id) do update set status_penyaluran = excluded.status_penyaluran, tanggal_penyaluran = excluded.tanggal_penyaluran;
  else
    delete from public.penerima_bantuan where pengajuan_id = _pengajuan_id;
  end if;
end $$;
revoke execute on function public.ubah_status_pengajuan(uuid, public.status_pengajuan, text) from public, anon;
grant execute on function public.ubah_status_pengajuan(uuid, public.status_pengajuan, text) to authenticated, service_role;

do $$
begin
  if exists (select 1 from pg_policies where roles && array['public', 'anon']::name[] and concat(qual, ' ', with_check) ~ '(^|[^A-Za-z0-9_.]|public\.)has_role\(') then
    raise exception 'a policy that calls has_role still applies to anon';
  end if;
end $$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

alter publication supabase_realtime add table public.pengajuan_bantuan;

-- ===== Data contoh (fiktif) =====
insert into public.jenis_bantuan (id, nama, kategori, deskripsi, syarat, nominal, kuota, periode) values
('11111111-0000-4000-8000-000000000001','Bantuan Sembako','Pangan','Paket kebutuhan pokok bulanan untuk keluarga prasejahtera.','KTP dan KK kelurahan setempat; penghasilan keluarga di bawah Rp2.000.000 per bulan.',250000,150,'Januari – Desember 2026'),
('11111111-0000-4000-8000-000000000002','Bantuan Pendidikan Anak','Pendidikan','Bantuan biaya perlengkapan sekolah untuk anak usia SD sampai SMA.','KK, surat keterangan aktif sekolah, dan surat keterangan tidak mampu.',750000,60,'Juli – Desember 2026'),
('11111111-0000-4000-8000-000000000003','Bantuan Kesehatan Lansia','Kesehatan','Bantuan pemeriksaan kesehatan dan vitamin untuk warga berusia 60 tahun ke atas.','KTP berusia minimal 60 tahun dan KK kelurahan setempat.',500000,80,'Januari – Desember 2026'),
('11111111-0000-4000-8000-000000000004','Bantuan Modal UMKM','Ekonomi','Bantuan modal usaha untuk pelaku usaha mikro di lingkungan kelurahan.','KTP, KK, dan surat keterangan usaha dari RT/RW.',2000000,30,'Maret – November 2026'),
('11111111-0000-4000-8000-000000000005','Perbaikan Rumah Tidak Layak Huni','Perumahan','Bantuan material untuk memperbaiki rumah yang tidak layak huni.','KTP, KK, bukti kepemilikan rumah, dan foto kondisi rumah.',10000000,10,'April – Oktober 2026'),
('11111111-0000-4000-8000-000000000006','Bantuan Langsung Tunai','Sosial','Bantuan tunai untuk keluarga terdampak kesulitan ekonomi.','KTP dan KK kelurahan setempat; tidak sedang menerima bantuan tunai lain.',600000,100,'Januari – Desember 2026');

insert into public.pengajuan_bantuan (jenis_bantuan_id, nama_pemohon, nik, no_kk, alamat, rt_rw, no_hp, pekerjaan, penghasilan, jumlah_tanggungan, alasan, status, catatan_petugas, created_at, updated_at)
select ('11111111-0000-4000-8000-00000000000' || v.j)::uuid, v.nama,
  '99990000000' || lpad(v.n::text,5,'0'), '99990100000' || lpad(v.n::text,5,'0'),
  'Jl. Contoh ' || v.jalan || ' No. ' || v.n, v.rt, '0800-0000-' || lpad(v.n::text,4,'0'),
  v.kerja, v.gaji, v.tg, v.alasan, v.st::public.status_pengajuan,
  case v.st when 'ditolak' then 'Data pendukung tidak lengkap.' when 'menunggu_verifikasi' then null else 'Data lengkap dan sesuai persyaratan.' end,
  v.tgl::timestamptz, v.tgl::timestamptz + interval '3 days'
from (values
 (1,1,'Asep Contoh','Melati','01/03','Buruh harian',1500000,3,'Penghasilan tidak menentu untuk kebutuhan pokok keluarga.','disalurkan','2026-01-08 09:10+07'),
 (2,6,'Siti Teladan','Mawar','02/03','Ibu rumah tangga',1200000,4,'Suami sedang tidak bekerja.','disalurkan','2026-01-21 10:30+07'),
 (3,3,'Ujang Percontohan','Anggrek','04/01','Tidak bekerja',600000,1,'Lansia tinggal sendiri dan butuh pemeriksaan rutin.','disalurkan','2026-02-04 08:45+07'),
 (4,1,'Neng Ilustrasi','Kenanga','03/02','Pedagang kecil',1800000,3,'Dagangan sepi beberapa bulan terakhir.','ditolak','2026-02-17 13:20+07'),
 (5,4,'Dadang Sampel','Dahlia','05/02','Pedagang gorengan',2200000,2,'Butuh modal untuk menambah gerobak.','disalurkan','2026-03-03 09:00+07'),
 (6,6,'Euis Simulasi','Melati','01/04','Buruh cuci',1000000,3,'Pendapatan tidak cukup untuk kebutuhan harian.','disalurkan','2026-03-12 11:15+07'),
 (7,1,'Cecep Fiktif','Cempaka','06/01','Tukang parkir',1400000,4,'Tanggungan keluarga cukup banyak.','disalurkan','2026-03-26 14:05+07'),
 (8,5,'Iis Rekaan','Flamboyan','02/05','Penjahit',1700000,3,'Atap rumah bocor dan dinding retak.','disetujui','2026-04-09 10:10+07'),
 (9,4,'Yayan Umpama','Mawar','03/03','Warung kelontong',2500000,2,'Ingin menambah stok barang warung.','ditolak','2026-04-22 15:40+07'),
 (10,3,'Mak Enok Contoh','Anggrek','04/02','Tidak bekerja',500000,0,'Butuh bantuan pemeriksaan dan vitamin.','disalurkan','2026-05-06 08:20+07'),
 (11,1,'Rina Peraga','Kenanga','05/01','Karyawan toko',1900000,2,'Kebutuhan pokok naik, penghasilan tetap.','disalurkan','2026-05-19 09:50+07'),
 (12,6,'Jajang Tiruan','Dahlia','06/03','Ojek pangkalan',1300000,3,'Penumpang berkurang drastis.','disalurkan','2026-06-02 10:00+07'),
 (13,2,'Ani Percobaan','Melati','01/02','Buruh pabrik',2100000,3,'Butuh seragam dan buku untuk dua anak.','disalurkan','2026-07-07 13:30+07'),
 (14,2,'Tatang Model','Cempaka','02/01','Sopir angkot',1800000,4,'Anak masuk SMP dan butuh perlengkapan.','disalurkan','2026-07-15 09:25+07'),
 (15,2,'Lilis Gambaran','Flamboyan','03/04','Pedagang sayur',1500000,3,'Biaya sekolah anak memberatkan.','ditolak','2026-07-28 11:45+07'),
 (16,1,'Oman Dummy','Mawar','04/03','Buruh bangunan',1600000,5,'Pekerjaan proyek sedang sepi.','disalurkan','2026-08-11 08:30+07'),
 (17,4,'Wati Latihan','Anggrek','05/04','Penjual kue',1400000,2,'Butuh oven untuk memperbesar produksi.','disetujui','2026-08-25 14:15+07'),
 (18,3,'Abah Karna Contoh','Kenanga','06/02','Tidak bekerja',700000,1,'Kontrol kesehatan rutin setiap bulan.','disalurkan','2026-09-08 09:05+07'),
 (19,6,'Yuli Sketsa','Dahlia','01/01','Asisten rumah tangga',1100000,2,'Orang tua tunggal dengan dua anak.','disetujui','2026-09-23 10:40+07'),
 (20,5,'Engkos Uji','Melati','02/02','Buruh tani',1300000,4,'Lantai rumah masih tanah.','ditolak','2026-10-06 13:10+07'),
 (21,1,'Imas Bayangan','Cempaka','03/01','Ibu rumah tangga',1500000,3,'Butuh bantuan pangan untuk keluarga.','disetujui','2026-10-20 09:35+07'),
 (22,2,'Dede Purwarupa','Flamboyan','04/04','Pedagang keliling',1700000,3,'Anak butuh perlengkapan sekolah.','sedang_diproses','2026-11-10 11:00+07'),
 (23,4,'Tuti Tampilan','Mawar','05/03','Usaha laundry',2300000,2,'Butuh mesin cuci tambahan.','sedang_diproses','2026-11-18 15:20+07'),
 (24,6,'Maman Cuplikan','Anggrek','06/04','Buruh harian',1200000,4,'Baru kehilangan pekerjaan tetap.','sedang_diproses','2026-11-27 08:55+07'),
 (25,1,'Nani Pratinjau','Kenanga','01/03','Penjual jamu',1400000,2,'Penghasilan menurun karena sakit.','menunggu_verifikasi','2026-12-02 10:15+07'),
 (26,3,'Aki Sobari Contoh','Dahlia','02/04','Tidak bekerja',600000,1,'Butuh bantuan biaya berobat.','menunggu_verifikasi','2026-12-05 09:45+07')
) as v(n,j,nama,jalan,rt,kerja,gaji,tg,alasan,st,tgl)
order by v.tgl;

insert into public.riwayat_verifikasi (pengajuan_id, nama_petugas, status_lama, status_baru, catatan, created_at)
select id, 'Petugas Verifikasi (contoh)', 'menunggu_verifikasi', status, catatan_petugas, created_at + interval '3 days'
from public.pengajuan_bantuan where status <> 'menunggu_verifikasi';

insert into public.penerima_bantuan (pengajuan_id, jenis_bantuan_id, nama, nik, alamat, rt_rw, nominal, status_penyaluran, tanggal_penyaluran, created_at)
select p.id, p.jenis_bantuan_id, p.nama_pemohon, p.nik, p.alamat, p.rt_rw, j.nominal,
  case when p.status = 'disalurkan' then 'sudah' else 'belum' end,
  case when p.status = 'disalurkan' then (p.created_at + interval '14 days')::date end,
  p.created_at + interval '3 days'
from public.pengajuan_bantuan p join public.jenis_bantuan j on j.id = p.jenis_bantuan_id
where p.status in ('disetujui','disalurkan');