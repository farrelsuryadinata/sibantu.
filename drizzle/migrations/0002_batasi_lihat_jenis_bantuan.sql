drop policy "Pengguna lihat semua bantuan" on public.jenis_bantuan;

create policy "Pengguna lihat bantuan aktif atau yang pernah diajukan" on public.jenis_bantuan
for select to authenticated
using (
  aktif
  or public.has_role(auth.uid(), 'admin')
  or public.has_role(auth.uid(), 'petugas')
  or exists (
    select 1 from public.pengajuan_bantuan p
    where p.jenis_bantuan_id = jenis_bantuan.id and p.user_id = auth.uid()
  )
);