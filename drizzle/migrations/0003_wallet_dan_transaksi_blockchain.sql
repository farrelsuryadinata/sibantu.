create table public.wallet_pengguna (
  user_id uuid primary key,
  alamat text not null unique,
  jaringan text not null default 'devnet' check (jaringan = 'devnet'),
  verified_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
grant select, delete on public.wallet_pengguna to authenticated;
grant all on public.wallet_pengguna to service_role;
alter table public.wallet_pengguna enable row level security;
create policy "Lihat wallet sendiri" on public.wallet_pengguna for select to authenticated using (user_id = auth.uid());
create policy "Admin lihat semua wallet" on public.wallet_pengguna for select to authenticated using (public.has_role(auth.uid(), 'admin'));
create policy "Lepas wallet sendiri" on public.wallet_pengguna for delete to authenticated using (user_id = auth.uid());

-- One-time challenge for proving wallet ownership; server-only (no grants, no policies).
create table public.wallet_tantangan (
  user_id uuid primary key,
  alamat text not null,
  nonce text not null,
  expires_at timestamptz not null
);
grant all on public.wallet_tantangan to service_role;
alter table public.wallet_tantangan enable row level security;

create table public.transaksi_blockchain (
  id uuid primary key default gen_random_uuid(),
  penerima_id uuid references public.penerima_bantuan(id) on delete set null,
  user_id uuid,
  nama_penerima text not null default '',
  alamat_wallet text not null,
  signature text not null unique,
  jaringan text not null default 'devnet' check (jaringan = 'devnet'),
  status text not null,
  slot bigint,
  waktu_blok timestamptz,
  jumlah_lamport bigint,
  catatan text,
  dicatat_oleh uuid,
  diperiksa_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index transaksi_blockchain_user_idx on public.transaksi_blockchain(user_id);
create index transaksi_blockchain_penerima_idx on public.transaksi_blockchain(penerima_id);
grant select on public.transaksi_blockchain to authenticated;
grant all on public.transaksi_blockchain to service_role;
alter table public.transaksi_blockchain enable row level security;
create policy "Admin lihat semua transaksi" on public.transaksi_blockchain for select to authenticated using (public.has_role(auth.uid(), 'admin'));
create policy "Warga lihat transaksi sendiri" on public.transaksi_blockchain for select to authenticated using (user_id = auth.uid());