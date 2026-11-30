"use client";

import { useEffect, useRef, useState } from "react";
import type { Address, Hex } from "viem";
import { utcStamp } from "@/lib/recorded";
import { browserRpc } from "@/lib/rpc";
import { parseDemoFixture, type DemoFixture } from "@/lib/try/demo-keys";
import { carrierOf, readGuestChain, readUqor, registerKem, registerMldsa, type WindowRun } from "@/lib/guest/chain";
import { guestCard, guestOpens, nextOneTime, relayOffer, short, vendorSeals, type GuestChainView, type GuestRelayMode, type Line } from "@/lib/guest/exchange";
import { FAUCET, STEPS, addressLink, parseQor, qor, remainingReserve, shortfall, stepCost, suggestedFundingUqor, txLinks, type StepId } from "@/lib/guest/plan";
import { QOREX_LIMITS, fundFromQorex, qorexAddress, qorexPresent } from "@/lib/guest/qorex";
import { checkRecorded, createGuest, deriveGuest, preparePublish, prepareReceipt, sendPublish, sendReceipt, type Derived, type Refusal } from "@/lib/guest/run";
import { addTx, backupText, forgetGuest, loadGuest, markDone, restoreText, saveGuest, type GuestRecord, type GuestTx } from "@/lib/guest/store";

const INVOICE = JSON.stringify({ invoiceId: "INV-0042", amount: "25000", token: "fUSD", from: "courier-demo-vendor", note: "Sealed to your own bundle on chain" });

type Zone = "account" | "fund" | "register" | "publish" | "exchange" | "receipt";

const LINE_TONE: Record<Line["tone"], string> = {
  sent: "border-brand/40 bg-brand-soft text-ink",
  received: "border-line-strong bg-surface-elevated text-ink",
  check: "border-transparent text-muted",
  refused: "border-refused/40 bg-refused-soft text-refused",
};

function message(error: unknown): string {
  return error instanceof Error ? error.message : "The action failed.";
}

function TxLinks({ tx }: { tx: GuestTx }) {
  const links = txLinks(tx.kind, tx.hash, tx.carrier);
  return (
    <span className="whitespace-nowrap">
      {links.explorer ? (
        <a className="underline" href={links.explorer} target="_blank" rel="noreferrer">
          explorer
        </a>
      ) : (
        <span className="text-muted">explorer (indexing)</span>
      )}{" "}
      ·{" "}
      <a className="underline" href={links.json} target="_blank" rel="noreferrer">
        JSON
      </a>
    </span>
  );
}

function Cost({ id }: { id: StepId }) {
  const step = stepCost(id);
  return (
    <p className="mt-1 text-[12.5px] text-muted" data-testid={`cost-${id}`}>
      Costs about {qor(step.expectUqor)} QOR (up to {qor(step.reserveUqor)} QOR). {step.txs}. {step.signing}
    </p>
  );
}

function RefusalLine({ refusal }: { refusal: Refusal }) {
  const ok = refusal.outcome === refusal.expected;
  return (
    <li className={`rounded-lg border px-3 py-2 text-[13px] ${ok ? "border-paid/40 bg-paid-soft text-ink" : "border-refused/50 bg-refused-soft text-refused"}`} data-testid="refusal-line">
      {refusal.label}: <strong>{refusal.outcome === "accepted" ? "accepted (should have been refused)" : `refused ${refusal.outcome}`}</strong>
      {ok ? " (as the contract must)" : ` (expected ${refusal.expected})`}
    </li>
  );
}

function Panel({ n, title, children, done }: { n: number; title: string; children: React.ReactNode; done?: boolean }) {
  return (
    <section className="rounded-xl border border-line bg-surface/90 p-4 sm:p-5" aria-label={title}>
      <h2 className="text-[16px] font-semibold tracking-[-0.01em]">
        <span className="mr-2 font-mono text-[13px] text-muted">{n}.</span>
        {title}
        {done ? <span className="ml-2 rounded-md bg-paid-soft px-2 py-0.5 text-[12px] font-medium text-paid">done</span> : null}
      </h2>
      <div className="mt-3 grid gap-3 text-[13.5px]">{children}</div>
    </section>
  );
}

const button = "inline-flex min-h-10 w-fit items-center rounded-xl bg-brand px-5 text-[14px] font-semibold text-on-brand disabled:opacity-50";
const quiet = "inline-flex min-h-9 w-fit items-center rounded-lg border border-line px-3 text-[13px] text-muted hover:text-ink disabled:opacity-50";

export function GuestRun() {
  const [fixture, setFixture] = useState<DemoFixture | null>(null);
  const [record, setRecord] = useState<GuestRecord | null>(null);
  const [derived, setDerived] = useState<Derived | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [balance, setBalance] = useState<bigint | null>(null);
  const [chain, setChain] = useState<GuestChainView | null>(null);
  const [busy, setBusy] = useState<Zone | null>(null);
  const [errors, setErrors] = useState<Partial<Record<Zone, string>>>({});
  const [progress, setProgress] = useState<string>("");
  const [refusals, setRefusals] = useState<{ publish: Refusal[]; receipt: Refusal[] }>({ publish: [], receipt: [] });
  const [relay, setRelay] = useState<GuestRelayMode>("honest");
  const [lines, setLines] = useState<{ vendor: Line[]; guest: Line[]; refused?: string }>({ vendor: [], guest: [] });
  const [stored, setStored] = useState<{ submitter: string; recordedAt: number } | null>(null);
  const [showPhrase, setShowPhrase] = useState(false);
  const [qorexFrom, setQorexFrom] = useState<string | null>(null);
  const [amount, setAmount] = useState(qor(suggestedFundingUqor()));
  const [hasQorex, setHasQorex] = useState(false);
  const recordRef = useRef<GuestRecord | null>(null);

  function commit(next: GuestRecord | null) {
    recordRef.current = next;
    setRecord(next);
    if (next) saveGuest(next);
  }

  function fail(zone: Zone, error: unknown) {
    setErrors((current) => ({ ...current, [zone]: message(error) }));
  }

  async function refresh(current: GuestRecord | null = recordRef.current, keys: Derived | null = derived, demo: DemoFixture | null = fixture) {
    if (!current || !demo) return;
    try {
      const [uqor, view] = await Promise.all([readUqor(current.cosmos), readGuestChain(browserRpc(), current, demo)]);
      setBalance(uqor);
      setChain(view);
      // What the chain already shows counts as done, even after a reload or a send whose reply was lost.
      let next = current;
      if (keys && view.guestMldsa && sameBytes(view.guestMldsa, keys.account.pqc.publicKey)) next = markDone(next, "register-mldsa");
      if (keys && view.guestRegistryKem && view.guestRegistryKem === hex(keys.keys.seal.mlkemPublicKey)) next = markDone(next, "register-kem");
      if (next.bundle && view.live && view.hash === next.bundle.hash) next = markDone(next, "publish");
      if (next !== current) commit(next);
      setErrors((errs) => ({ ...errs, fund: undefined }));
    } catch (error) {
      fail("fund", error);
    }
  }

  useEffect(() => {
    let live = true;
    setHasQorex(qorexPresent());
    void import("@/fixtures/demo/identities.json").then(async (module) => {
      const demo = parseDemoFixture(module.default);
      const saved = loadGuest();
      const keys = saved ? await deriveGuest(saved.mnemonic) : null;
      if (!live) return;
      setFixture(demo);
      recordRef.current = saved;
      setRecord(saved);
      setDerived(keys);
      setLoaded(true);
      if (saved) await refresh(saved, keys, demo);
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function create() {
    setBusy("account");
    try {
      const fresh = await createGuest();
      const keys = await deriveGuest(fresh.mnemonic);
      commit(fresh);
      setDerived(keys);
      await refresh(fresh, keys);
    } catch (error) {
      fail("account", error);
    } finally {
      setBusy(null);
    }
  }

  function backup() {
    if (!record) return;
    const blob = new Blob([backupText(record)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `courier-guest-${record.cosmos.slice(0, 12)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
    commit({ ...record, backedUp: true });
  }

  async function restore(file: File) {
    const parsed = restoreText(await file.text());
    if (!parsed) return fail("account", new Error("That file is not a Courier guest backup."));
    const keys = await deriveGuest(parsed.mnemonic);
    if (keys.account.cosmos !== parsed.cosmos) return fail("account", new Error("The backup's phrase does not derive its address. Nothing was restored."));
    commit(parsed);
    setDerived(keys);
    await refresh(parsed, keys);
  }

  function forget() {
    if (!record) return;
    const warn = record.backedUp ? "" : " You have not downloaded a backup: its test QOR and prekey secrets will be gone.";
    if (!window.confirm(`Forget this guest account in this browser?${warn}`)) return;
    forgetGuest();
    recordRef.current = null;
    setRecord(null);
    setDerived(null);
    setChain(null);
    setBalance(null);
    setLines({ vendor: [], guest: [] });
    setRefusals({ publish: [], receipt: [] });
    setStored(null);
  }

  function logTx(step: GuestTx["step"], label: string, kind: GuestTx["kind"], hash: string) {
    const current = recordRef.current;
    if (!current) return;
    commit(addTx(current, { step, label, kind, hash }));
  }

  async function fillCarrier(hash: string) {
    for (let i = 0; i < 6; i++) {
      const carrier = await carrierOf(hash as Hex);
      if (carrier) {
        const current = recordRef.current;
        if (!current) return;
        commit({ ...current, txs: current.txs.map((tx) => (tx.hash === hash ? { ...tx, carrier } : tx)) });
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 2500));
    }
  }

  async function fundQorex() {
    if (!record) return;
    const uqor = parseQor(amount);
    if (!uqor || uqor <= 0n) return fail("fund", new Error("Enter an amount in QOR, for example 1.5."));
    setBusy("fund");
    try {
      const sent = await fundFromQorex(record.cosmos, uqor);
      setQorexFrom(sent.from);
      logTx("fund", `QoreX sent ${qor(uqor)} QOR from ${sent.from}`, "cosmos", sent.hash);
      await new Promise((resolve) => setTimeout(resolve, 4000));
      await refresh();
    } catch (error) {
      fail("fund", error);
    } finally {
      setBusy(null);
    }
  }

  async function connectQorex() {
    try {
      setQorexFrom(await qorexAddress());
    } catch (error) {
      fail("fund", error);
    }
  }

  function enough(id: StepId): boolean {
    if (balance === null) return false;
    const missing = shortfall(id, balance);
    if (missing) fail(id === "register-mldsa" || id === "register-kem" ? "register" : (id as Zone), new Error(missing));
    return !missing;
  }

  async function register(id: "register-mldsa" | "register-kem") {
    if (!derived || !enough(id)) return;
    setBusy("register");
    setErrors((errs) => ({ ...errs, register: undefined }));
    try {
      const hash = id === "register-mldsa" ? await registerMldsa(derived.account) : await registerKem(derived.account, derived.keys.seal.mlkemPublicKey);
      logTx(id, id === "register-mldsa" ? "Register ML-DSA-87 key (proof of possession)" : "Register ML-KEM-1024 identity key", "cosmos", hash);
      commit(markDone(recordRef.current!, id));
      await refresh();
    } catch (error) {
      fail("register", error);
    } finally {
      setBusy(null);
    }
  }

  function windowLogger(step: StepId, call: string) {
    return (label: string, hash: string) => {
      const kind = label === "call" ? "evm" : "cosmos";
      logTx(step, label === "call" ? call : `${label === "open window" ? "Open" : "Close"} scoped EVM window (${step === "publish" ? "PrekeyDirectory" : "DeliveryReceipts"})`, kind, hash);
      setProgress(`${label}: ${hash}`);
    };
  }

  async function publish() {
    if (!derived || !chain || !enough("publish")) return;
    setBusy("publish");
    setErrors((errs) => ({ ...errs, publish: undefined }));
    try {
      const prepared = await preparePublish(browserRpc(), derived, chain.now);
      setRefusals((current) => ({ ...current, publish: [prepared.refusal] }));
      if (prepared.refusal.outcome !== prepared.refusal.expected) throw new Error(`A forged signature was not refused SignatureInvalid (${prepared.refusal.outcome}). Nothing was sent.`);
      if (prepared.genuine !== "accepted") throw new Error(`PrekeyDirectory refused the genuine publish in eth_call: ${prepared.genuine}. Nothing was sent.`);
      // Keep the bundle's secrets before sending, so a publish that lands is never without them.
      commit({ ...recordRef.current!, bundle: prepared.saved, delivery: undefined });
      const run: WindowRun = await sendPublish(derived, prepared.data, windowLogger("publish", `PrekeyDirectory.publish(${short(prepared.saved.hash)})`));
      void fillCarrier(run.callHash);
      commit(markDone(recordRef.current!, "publish"));
      await refresh();
    } catch (error) {
      fail("publish", error);
    } finally {
      setProgress("");
      setBusy(null);
    }
  }

  async function exchange() {
    const current = recordRef.current;
    if (!derived || !fixture || !current?.bundle) return;
    setBusy("exchange");
    setErrors((errs) => ({ ...errs, exchange: undefined }));
    setLines({ vendor: [], guest: [] });
    try {
      const view = await readGuestChain(browserRpc(), current, fixture);
      setChain(view);
      const vendor = await deriveGuest(fixture.vendor.mnemonic);
      const card = guestCard(derived.keys);
      const offered = relayOffer(relay, current.bundle, card, hex(derived.keys.seal.mlkemPublicKey));
      const index = nextOneTime(current.bundle);
      const sealed = vendorSeals({ fixture, vendorMldsaSecret: vendor.account.pqc.secretKey, guest: current, chain: view, offered, oneTimeIndex: index, invoiceText: INVOICE });
      if (!sealed.ok) {
        setLines({ vendor: sealed.lines, guest: [], refused: sealed.code });
        return;
      }
      const opened = guestOpens({ fixture, handshake: sealed.handshake, saved: current.bundle, guestX25519Secret: derived.keys.seal.x25519SecretKey.slice(), chain: view });
      setLines({ vendor: sealed.lines, guest: opened.lines, refused: opened.ok ? undefined : opened.code });
      if (!opened.ok) return;
      commit({
        ...current,
        bundle: opened.saved,
        done: { ...current.done, receipt: undefined },
        delivery: {
          conversationId: opened.conversationId,
          counter: 0,
          ciphertextHash: opened.ciphertextHash,
          oneTimeIndex: sealed.handshake.oneTimeIndex,
          invoiceText: opened.text,
          sender: fixture.vendor.evm,
          at: new Date().toISOString(),
        },
      });
      setStored(null);
      setRefusals((r) => ({ ...r, receipt: [] }));
    } catch (error) {
      fail("exchange", error);
    } finally {
      setBusy(null);
    }
  }

  async function receipt() {
    const current = recordRef.current;
    if (!derived || !current?.delivery || !enough("receipt")) return;
    setBusy("receipt");
    setErrors((errs) => ({ ...errs, receipt: undefined }));
    try {
      const rpc = browserRpc();
      const prepared = await prepareReceipt(rpc, derived, current.delivery);
      setRefusals((r) => ({ ...r, receipt: [prepared.refusal] }));
      if (prepared.refusal.outcome !== prepared.refusal.expected) throw new Error(`A forged receipt was not refused SignatureInvalid (${prepared.refusal.outcome}). Nothing was sent.`);
      if (prepared.genuine !== "accepted") throw new Error(`DeliveryReceipts refused the genuine receipt in eth_call: ${prepared.genuine}. Nothing was sent.`);
      const run = await sendReceipt(derived, prepared.data, windowLogger("receipt", `DeliveryReceipts.record(${short(current.delivery.conversationId)}, 0, ${short(current.delivery.ciphertextHash)})`));
      void fillCarrier(run.callHash);
      commit(markDone(recordRef.current!, "receipt"));
      const after = await checkRecorded(rpc, derived, prepared.data, prepared.args as { conversationId: Hex; counter: number; ciphertextHash: Hex; recipient: Address });
      setStored(after.stored);
      setRefusals((r) => ({ ...r, receipt: [prepared.refusal, after.again] }));
      await refresh();
    } catch (error) {
      fail("receipt", error);
    } finally {
      setProgress("");
      setBusy(null);
    }
  }

  const done = (id: StepId) => Boolean(record?.done[id]);
  const err = (zone: Zone) =>
    errors[zone] ? (
      <p role="alert" data-testid={`error-${zone}`} className="rounded-lg border border-refused/40 bg-refused-soft px-3 py-2 text-[13px] text-refused">
        {errors[zone]}
      </p>
    ) : null;

  if (!loaded) return <p className="mt-6 text-[14px] text-muted">Loading…</p>;

  return (
    <div className="mt-6 flex flex-col gap-5">
      <p data-testid="live-warning" className="rounded-xl border border-brand/40 bg-brand-soft px-4 py-3 text-[13.5px] text-ink">
        <strong className="font-semibold">Real transactions on QoreChain Diana testnet.</strong> Every one is signed in this browser by a guest account this
        page makes for you, and paid with test QOR you send it. No server holds a key or pays a fee. The guest&rsquo;s recovery phrase and prekey secrets stay
        in this browser&rsquo;s storage; anyone with access to this browser could spend its test QOR.
      </p>

      <Panel n={1} title="Your guest account" done={Boolean(record)}>
        {!record ? (
          <>
            <p className="text-muted">
              A 24-word recovery phrase is made here. The account, its ML-DSA-87 key, its ML-KEM-1024 identity key and its X25519 key are all derived from it in
              this page.
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={button} onClick={() => void create()} disabled={busy !== null}>
                {busy === "account" ? "Making keys…" : "Create a guest account"}
              </button>
              <label className={quiet}>
                Restore a backup
                <input type="file" accept="application/json" className="hidden" onChange={(event) => event.target.files?.[0] && void restore(event.target.files[0])} />
              </label>
            </div>
          </>
        ) : (
          <>
            <dl className="grid gap-1 font-mono text-[12.5px] break-all">
              <div>
                <dt className="inline text-muted">qor1 address: </dt>
                <dd className="inline text-ink" data-testid="guest-cosmos">
                  {record.cosmos}
                </dd>{" "}
                <a className="font-sans text-[12px] underline" href={addressLink(record.cosmos)} target="_blank" rel="noreferrer">
                  explorer
                </a>
              </div>
              <div>
                <dt className="inline text-muted">EVM address: </dt>
                <dd className="inline text-ink" data-testid="guest-evm">
                  {record.evm}
                </dd>
              </div>
              <div>
                <dt className="inline text-muted">created: </dt>
                <dd className="inline">{record.createdAt}</dd>
              </div>
            </dl>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={quiet} onClick={backup}>
                Back up (download)
              </button>
              <button type="button" className={quiet} onClick={() => setShowPhrase((value) => !value)}>
                {showPhrase ? "Hide recovery phrase" : "Show recovery phrase"}
              </button>
              <button type="button" className={quiet} onClick={forget}>
                Forget this account
              </button>
            </div>
            {showPhrase ? <p className="rounded-lg border border-line bg-canvas p-3 font-mono text-[12.5px]" data-testid="phrase">{record.mnemonic}</p> : null}
            {!record.backedUp ? <p className="text-[12.5px] text-muted">Not backed up yet. Forgetting it, or clearing site data, loses its test QOR and prekey secrets.</p> : null}
          </>
        )}
        {err("account")}
      </Panel>

      {record ? (
        <>
          <Panel n={2} title="Fund it with test QOR" done={balance !== null && balance >= remainingReserve(doneSet(record))}>
            <p>
              Balance:{" "}
              <strong data-testid="balance">{balance === null ? "not read yet" : `${qor(balance)} QOR`}</strong>. The remaining steps can take up to{" "}
              <strong data-testid="needed">{qor(remainingReserve(doneSet(record)))} QOR</strong>{" "}
              (suggested funding for a fresh account: {qor(suggestedFundingUqor())} QOR).
            </p>
            <ul className="list-disc space-y-1 pl-5 text-muted">
              <li>
                Faucet: open the{" "}
                <a className="underline" href={FAUCET} target="_blank" rel="noreferrer">
                  QoreChain dashboard faucet
                </a>{" "}
                and paste <code className="font-mono text-[12px] break-all">{record.cosmos}</code>.
              </li>
              <li>
                QoreX: {hasQorex ? "connected wallets send from your own QoreX account; QoreX shows and signs the transfer." : "not detected in this browser (install it, or use the faucet)."}
              </li>
            </ul>
            <div className="flex flex-wrap items-end gap-2">
              <label className="text-[12.5px] text-muted">
                Amount (QOR)
                <input value={amount} onChange={(event) => setAmount(event.target.value)} className="mt-1 block w-28 rounded-lg border border-line bg-canvas px-3 py-2 text-[14px] text-ink" />
              </label>
              <button type="button" className={button} onClick={() => void fundQorex()} disabled={busy !== null || !hasQorex} data-testid="qorex-fund">
                {busy === "fund" ? "Waiting for QoreX…" : "Send from QoreX"}
              </button>
              <button type="button" className={quiet} onClick={() => void connectQorex()} disabled={!hasQorex}>
                Who am I in QoreX?
              </button>
              <button type="button" className={quiet} onClick={() => void refresh()}>
                Read balance again
              </button>
            </div>
            {qorexFrom ? <p className="font-mono text-[12.5px]" data-testid="qorex-from">QoreX account: {qorexFrom}</p> : null}
            <p className="text-[12.5px] text-muted" data-testid="qorex-limits">
              {QOREX_LIMITS}
            </p>
            {err("fund")}
          </Panel>

          <Panel n={3} title="Register your keys on chain" done={done("register-mldsa") && done("register-kem")}>
            {(["register-mldsa", "register-kem"] as const).map((id) => (
              <div key={id}>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" className={button} disabled={busy !== null || done(id) || (id === "register-kem" && !done("register-mldsa"))} onClick={() => void register(id)}>
                    {done(id) ? `${stepCost(id).label}: done` : stepCost(id).label}
                  </button>
                </div>
                <Cost id={id} />
              </div>
            ))}
            {chain ? (
              <p className="text-[12.5px] text-muted" data-testid="key-state">
                Chain: ML-DSA-87 {chain.guestMldsa ? "registered (possession proven)" : "not registered"} · ML-KEM-1024{" "}
                {chain.guestRegistryKem ? `registered (${short(chain.guestRegistryKem)})` : "not registered"}
              </p>
            ) : null}
            {err("register")}
          </Panel>

          <Panel n={4} title="Publish your prekey bundle hash" done={done("publish")}>
            <p className="text-muted">
              A fresh bundle (20 one-time ML-KEM-1024 + X25519 entries, a signed X25519 prekey, a last-resort ML-KEM prekey) is made here; its keccak256 and a
              7-day expiry are signed with your ML-DSA-87 key over <code className="font-mono text-[12px]">(9800, directory, you, hash, expiry)</code>. First a copy
              with one flipped signature byte is sent to <code className="font-mono text-[12px]">eth_call</code>: it must be refused{" "}
              <code className="font-mono text-[12px]">SignatureInvalid</code>.
            </p>
            <button type="button" className={button} disabled={busy !== null || !done("register-mldsa")} onClick={() => void publish()}>
              {busy === "publish" ? "Publishing…" : done("publish") ? "Publish a new bundle" : "Publish my bundle"}
            </button>
            <Cost id="publish" />
            {refusals.publish.length ? <ol className="grid gap-2">{refusals.publish.map((r, i) => <RefusalLine key={i} refusal={r} />)}</ol> : null}
            {chain && chain.expiry > 0 ? (
              <p className="font-mono text-[12px] break-all text-muted" data-testid="current">
                PrekeyDirectory.current(you) = {chain.hash} · {chain.live ? `live until ${utcStamp(chain.expiry)}` : "expired"}
              </p>
            ) : null}
            {busy === "publish" && progress ? <p className="font-mono text-[12px] break-all text-muted">{progress}</p> : null}
            {err("publish")}
          </Panel>

          <Panel n={5} title="Receive a sealed invoice at your bundle" done={Boolean(record.delivery)}>
            <p className="text-muted">
              The public demo vendor (<code className="font-mono text-[12px]">courier-demo-vendor</code>, played by this page with its committed keys) reads{" "}
              <em>your</em> bundle hash, your ML-KEM-1024 registry key and your ML-DSA-87 key from the chain, checks the bundle and your recipient card against
              them, and seals {INVOICE.length} bytes to your next one-time prekey. You open it with secrets that exist only in this browser. No transaction.
            </p>
            <div role="radiogroup" aria-label="Relay" className="inline-flex w-fit flex-wrap rounded-xl border border-line-strong p-1">
              {(["honest", "lying", "lying-card"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={relay === mode}
                  onClick={() => setRelay(mode)}
                  className={`min-h-9 rounded-lg px-3 text-[13px] font-medium ${relay === mode ? (mode !== "honest" ? "bg-refused text-white" : "bg-brand text-on-brand") : "text-muted hover:text-ink"}`}
                >
                  {mode === "honest" ? "Honest relay" : mode === "lying" ? "Lying: swap my bundle" : "Lying: swap my card key"}
                </button>
              ))}
            </div>
            <button type="button" className={button} disabled={busy !== null || !done("publish") || !done("register-kem")} onClick={() => void exchange()}>
              {busy === "exchange" ? "Sealing…" : "Vendor seals INV-0042 to me"}
            </button>
            {lines.refused ? (
              <p role="alert" data-testid="exchange-refused" className="rounded-lg border-2 border-refused bg-refused-soft px-3 py-2 text-[14px] font-semibold text-refused">
                Refused {lines.refused}. Nothing was sealed{lines.refused === "BUNDLE_HASH" || lines.refused === "CARD" ? " by the vendor" : ""}.
              </p>
            ) : null}
            <div className="grid gap-3 md:grid-cols-2">
              {(["vendor", "guest"] as const).map((side) => (
                <ol key={side} className="grid content-start gap-2" data-testid={`${side}-lines`}>
                  <li className="text-[12.5px] font-semibold">{side === "vendor" ? "Vendor (sender)" : "You (recipient)"}</li>
                  {lines[side].map((line, i) => (
                    <li key={i} className={`rounded-lg border px-3 py-2 text-[13px] break-words ${LINE_TONE[line.tone]}`}>
                      {line.text}
                    </li>
                  ))}
                </ol>
              ))}
            </div>
            {record.delivery ? (
              <p className="font-mono text-[12px] break-all text-muted" data-testid="delivery">
                conversation {record.delivery.conversationId} · counter 0 · ciphertext hash {record.delivery.ciphertextHash} · one-time entry{" "}
                {record.delivery.oneTimeIndex ?? "none (last resort)"}
              </p>
            ) : null}
            {err("exchange")}
          </Panel>

          <Panel n={6} title="Record your delivery receipt on chain" done={done("receipt")}>
            <p className="text-muted">
              You sign <code className="font-mono text-[12px]">(courier.receipt.v1, 9800, conversation, 0, keccak256(ciphertext), you)</code> with your ML-DSA-87
              key. DeliveryReceipts checks it with <code className="font-mono text-[12px]">pqcVerify</code> against the key you registered in step 3. A flipped
              byte is tried first in <code className="font-mono text-[12px]">eth_call</code>; afterwards the same receipt is tried again and must be refused{" "}
              <code className="font-mono text-[12px]">AlreadyRecorded</code>.
            </p>
            <button type="button" className={button} disabled={busy !== null || !record.delivery || done("receipt")} onClick={() => void receipt()}>
              {busy === "receipt" ? "Recording…" : done("receipt") ? "Receipt recorded" : "Sign and record my receipt"}
            </button>
            <Cost id="receipt" />
            {refusals.receipt.length ? <ol className="grid gap-2">{refusals.receipt.map((r, i) => <RefusalLine key={i} refusal={r} />)}</ol> : null}
            {stored ? (
              <p className="text-[13px]" data-testid="stored">
                DeliveryReceipts.receipt(…) = submitter {stored.submitter}, recorded at {utcStamp(stored.recordedAt)}.
              </p>
            ) : null}
            {busy === "receipt" && progress ? <p className="font-mono text-[12px] break-all text-muted">{progress}</p> : null}
            {err("receipt")}
          </Panel>

          <section className="rounded-xl border border-line bg-surface/90 p-4 sm:p-5">
            <h2 className="text-[16px] font-semibold tracking-[-0.01em]">Your transactions</h2>
            {record.txs.length === 0 ? (
              <p className="mt-2 text-[13px] text-muted">None yet.</p>
            ) : (
              <ol className="mt-3 grid gap-2 text-[12.5px]" data-testid="tx-list">
                {record.txs.map((tx) => (
                  <li key={tx.hash} className="rounded-lg border border-line px-3 py-2">
                    <p className="text-ink">{tx.label}</p>
                    <p className="font-mono break-all text-muted">
                      {tx.hash} · <TxLinks tx={tx} />
                    </p>
                  </li>
                ))}
              </ol>
            )}
            <p className="mt-3 text-[12px] text-muted">
              The explorer opens on mainnet: press <strong>Testnet</strong> once if a link says &ldquo;Transaction not found&rdquo;. An EVM (0x) transaction travels
              inside a Cosmos carrier; its explorer link appears once the carrier is indexed, and its JSON link works at once.
            </p>
          </section>
        </>
      ) : null}

      <section className="rounded-xl border border-line bg-surface/90 p-4 text-[13.5px] leading-relaxed text-muted sm:p-5">
        <h2 className="text-[15px] font-semibold text-ink">What is real here, and what is not</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          <li>
            Real, on QoreChain Diana, signed in this browser: the ML-DSA-87 registration with proof of possession, the ML-KEM-1024 registration, the scoped EVM
            windows (hybrid-signed open and close), <code className="font-mono">PrekeyDirectory.publish</code> of your own bundle hash (ML-DSA-87 checked by{" "}
            <code className="font-mono">pqcVerify</code>) and <code className="font-mono">DeliveryReceipts.record</code> of your receipt (same check). Every refusal
            shown is the contract&rsquo;s answer to <code className="font-mono">eth_call</code>.
          </li>
          <li>
            Real, in this browser: your bundle, your one-time prekeys (private to this browser, so they stay one-time and are wiped when used), the handshake and
            the checks against the chain. This is Courier&rsquo;s protocol code from <code className="font-mono">src/ts</code>.
          </li>
          <li>
            Played by the page: the sender is the public demo vendor, whose secret keys are committed on purpose, and the relay runs in this page (there is no hosted
            relay). The vendor&rsquo;s ML-DSA-87 signature is still checked against the key the chain holds for it.
          </li>
          <li>QoreX funds the guest and names you; it does not sign the publish or the receipt (see step 2).</li>
          <li>No payment is made: MemoPay is not called here.</li>
        </ul>
      </section>
    </div>
  );
}

function hex(bytes: Uint8Array): string {
  let out = "0x";
  for (const byte of bytes) out += byte.toString(16).padStart(2, "0");
  return out;
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, i) => byte === b[i]);
}

function doneSet(record: GuestRecord): Set<StepId> {
  return new Set(STEPS.map((step) => step.id).filter((id) => record.done[id]));
}
