update public.user_roles set role = 'admin' where user_id = (select id from auth.users where email = 'admin@sibantu.demo');
update public.user_roles set role = 'petugas' where user_id = (select id from auth.users where email = 'petugas@sibantu.demo');
update public.profiles set nik = '9999000000099001', no_hp = '0800-0000-9001', alamat = 'Jl. Contoh Melati No. 99', rt_rw = '01/01'
  where id = (select id from auth.users where email = 'warga@sibantu.demo');

insert into public.pengajuan_bantuan (user_id, jenis_bantuan_id, nama_pemohon, nik, no_kk, alamat, rt_rw, no_hp, pekerjaan, penghasilan, jumlah_tanggungan, alasan, status, catatan_petugas, created_at, updated_at)
select u.id, v.j::uuid, 'Warga Contoh', '9999000000099001', '9999010000099001', 'Jl. Contoh Melati No. 99', '01/01', '0800-0000-9001', 'Pedagang kecil', 1500000, 3, v.alasan, v.st::public.status_pengajuan, v.cat, v.tgl::timestamptz, v.tgl::timestamptz + interval '3 days'
from auth.users u, (values
 ('11111111-0000-4000-8000-000000000001','Kebutuhan pokok keluarga belum tercukupi.','disalurkan','Data lengkap dan sesuai persyaratan.','2026-06-16 09:00+07'),
 ('11111111-0000-4000-8000-000000000002','Anak membutuhkan perlengkapan sekolah.','sedang_diproses','Data lengkap, menunggu keputusan admin.','2026-11-24 10:30+07'),
 ('11111111-0000-4000-8000-000000000004','Ingin menambah modal dagangan.','menunggu_verifikasi',null,'2026-12-04 14:00+07')
) as v(j,alasan,st,cat,tgl)
where u.email = 'warga@sibantu.demo'
order by v.tgl;

insert into public.riwayat_verifikasi (pengajuan_id, nama_petugas, status_lama, status_baru, catatan, created_at)
select p.id, 'Petugas Verifikasi (contoh)', 'menunggu_verifikasi', p.status, p.catatan_petugas, p.created_at + interval '3 days'
from public.pengajuan_bantuan p where p.user_id = (select id from auth.users where email = 'warga@sibantu.demo') and p.status <> 'menunggu_verifikasi';

insert into public.penerima_bantuan (pengajuan_id, jenis_bantuan_id, nama, nik, alamat, rt_rw, nominal, status_penyaluran, tanggal_penyaluran, created_at)
select p.id, p.jenis_bantuan_id, p.nama_pemohon, p.nik, p.alamat, p.rt_rw, j.nominal, 'sudah', (p.created_at + interval '14 days')::date, p.created_at + interval '3 days'
from public.pengajuan_bantuan p join public.jenis_bantuan j on j.id = p.jenis_bantuan_id
where p.user_id = (select id from auth.users where email = 'warga@sibantu.demo') and p.status = 'disalurkan';