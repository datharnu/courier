import type { Metadata } from "next";
import Link from "next/link";
import { GuestRun } from "@/components/guest-run";

export const metadata: Metadata = { title: "Courier · Do it for real" };

export default function LivePage() {
  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-24">
      <div className="pt-8">
        <p className="text-[13px] font-medium text-brand">Try it in this browser · real transactions</p>
        <h1 className="mt-2 text-[30px] leading-[1.12] font-medium tracking-[-0.03em] sm:text-[38px]">Do it for real.</h1>
        <p className="mt-3 max-w-[70ch] text-[15px] text-muted">
          Make a guest account in this browser, fund it with test QOR (QoreX or the faucet), register its ML-DSA-87 and ML-KEM-1024 keys, publish your own
          prekey bundle hash to PrekeyDirectory, receive an invoice sealed to that bundle, and record your ML-DSA-87 delivery receipt on DeliveryReceipts. Every
          transaction hash is yours. The simulated lying-relay demo, with nothing sent, is still at{" "}
          <Link className="underline" href="/app/try">
            /app/try
          </Link>
          .
        </p>
      </div>
      <GuestRun />
    </div>
  );
}
