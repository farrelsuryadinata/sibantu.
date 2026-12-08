import { JARINGAN } from "./solana-tx";

// Solana Web3.js is loaded on demand in the browser so it never weighs on pages that do not use it.
async function koneksi() {
  const { Connection, clusterApiUrl } = await import("@solana/web3.js");
  return new Connection(clusterApiUrl(JARINGAN), "confirmed");
}

/** Devnet balance of a public address, in lamports. */
export async function saldoDevnet(alamat: string): Promise<number> {
  const { PublicKey } = await import("@solana/web3.js");
  return (await koneksi()).getBalance(new PublicKey(alamat));
}

export type StatusJaringan = "finalized" | "confirmed" | "processed" | "gagal" | "tidak_ditemukan";

/** Current status of a transaction signature on Devnet. */
export async function statusSignature(signature: string): Promise<StatusJaringan> {
  const { value } = await (
    await koneksi()
  ).getSignatureStatus(signature, {
    searchTransactionHistory: true,
  });
  if (!value) return "tidak_ditemukan";
  if (value.err) return "gagal";
  return value.confirmationStatus ?? "confirmed";
}

/**
 * Builds a Devnet SOL transfer and requests explicit signature + broadcast from the connected Phantom wallet.
 * Never touches Mainnet and never stores or requests private keys.
 */
export async function kirimTransferDevnet(params: {
  dariAlamat: string;
  keAlamat: string;
  lamport: number;
  signAndSend: (tx: unknown) => Promise<{ signature: string }>;
}): Promise<{ signature: string }> {
  const { PublicKey, SystemProgram, Transaction } = await import("@solana/web3.js");
  const conn = await koneksi();
  const fromPubkey = new PublicKey(params.dariAlamat);
  const toPubkey = new PublicKey(params.keAlamat);

  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash("confirmed");
  const tx = new Transaction({
    feePayer: fromPubkey,
    blockhash,
    lastValidBlockHeight,
  }).add(
    SystemProgram.transfer({
      fromPubkey,
      toPubkey,
      lamports: params.lamport,
    }),
  );

  const { signature } = await params.signAndSend(tx);
  await conn.confirmTransaction({ signature, blockhash, lastValidBlockHeight }, "confirmed");
  return { signature };
}
