import bs58 from "bs58";
import nacl from "tweetnacl";
import { describe, expect, it } from "vitest";

import {
  JARINGAN,
  RPC_DEVNET,
  alamatValid,
  bait,
  pesanTantangan,
  ringkasTransaksi,
  verifikasiTandaTangan,
} from "./solana-tx";

const pasangan = nacl.sign.keyPair();
const alamat = bs58.encode(pasangan.publicKey);
const tandaTangani = (pesan: string, kunci = pasangan.secretKey) =>
  bs58.encode(nacl.sign.detached(bait(pesan), kunci));

describe("jaringan Solana", () => {
  it("hanya memakai Devnet, bukan Mainnet", () => {
    expect(JARINGAN).toBe("devnet");
    expect(RPC_DEVNET).toContain("devnet");
    expect(RPC_DEVNET).not.toContain("mainnet");
  });
});

describe("bukti kepemilikan wallet", () => {
  const pesan = pesanTantangan(alamat, "kode-123");

  it("menerima tanda tangan dari pemilik wallet", () => {
    expect(verifikasiTandaTangan(pesan, tandaTangani(pesan), alamat)).toBe(true);
  });

  it("menolak tanda tangan dari wallet lain", () => {
    const lain = nacl.sign.keyPair();
    expect(verifikasiTandaTangan(pesan, tandaTangani(pesan, lain.secretKey), alamat)).toBe(false);
  });

  it("menolak tanda tangan untuk kode yang berbeda", () => {
    const pesanLama = pesanTantangan(alamat, "kode-lama");
    expect(verifikasiTandaTangan(pesan, tandaTangani(pesanLama), alamat)).toBe(false);
  });

  it("menolak alamat yang bukan alamat Solana", () => {
    expect(alamatValid(alamat)).toBe(true);
    expect(alamatValid("bukan-alamat")).toBe(false);
  });
});

describe("validasi transaksi", () => {
  const tx = {
    slot: 10,
    blockTime: 1_800_000_000,
    meta: {
      err: null,
      preBalances: [5_000_000_000, 0],
      postBalances: [3_999_995_000, 1_000_000_000],
    },
    transaction: { message: { accountKeys: ["PENGIRIM", alamat] } },
  };

  it("menghitung dana yang diterima wallet penerima", () => {
    const r = ringkasTransaksi(tx, alamat);
    expect(r.melibatkanWallet).toBe(true);
    expect(r.gagal).toBe(false);
    expect(r.selisihLamport).toBe(1_000_000_000);
  });

  it("menandai transaksi yang tidak melibatkan wallet penerima", () => {
    expect(ringkasTransaksi(tx, "WALLET_LAIN").melibatkanWallet).toBe(false);
  });

  it("menandai transaksi yang gagal di jaringan", () => {
    expect(
      ringkasTransaksi({ ...tx, meta: { ...tx.meta, err: { InstructionError: [] } } }, alamat)
        .gagal,
    ).toBe(true);
  });
});
