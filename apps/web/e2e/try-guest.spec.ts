import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page, type Route } from "@playwright/test";
import { pqVerify } from "@qorechain/qoresign";
import {
  bytesToHex,
  decodeFunctionData,
  encodeErrorResult,
  encodeFunctionResult,
  hexToBytes,
  keccak256,
  parseTransaction,
  toHex,
  type Address,
  type Hex,
} from "viem";
import { PQC_STATUS, directoryAbi, encodeBundle, encodeReceipt, pqcAbi, receiptsAbi } from "../lib/check";
import { DELIVERY_RECEIPTS, DIRECTORY } from "../lib/recorded";
import { parseDemoFixture } from "../lib/try/demo-keys";
import { createGuest, deriveGuest } from "../lib/guest/run";
import { STORAGE_KEY, type GuestRecord } from "../lib/guest/store";

/**
 * /app/try/live against a mocked, stateful chain: nothing leaves the machine. The page signs every
 * transaction for real; the mock decodes what it is sent and checks every ML-DSA-87 signature with
 * pqVerify, the way PrekeyDirectory and DeliveryReceipts do with pqcVerify, so a wrong encoding fails here.
 */
const fixture = parseDemoFixture(JSON.parse(readFileSync(join(process.cwd(), "fixtures/demo/identities.json"), "utf8")));
const NOW = Math.floor(Date.now() / 1000);
const GAS_PRICE = 112_500_000_000n;

type Chain = {
  mldsa: boolean;
  kem: boolean;
  window: boolean;
  seq: number;
  current: { hash: Hex; expiry: bigint } | null;
  receipts: Map<string, Address>;
  broadcasts: string[];
  evmCalls: string[];
};

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
}

function randomHash(): string {
  return Array.from({ length: 32 }, () => Math.floor(Math.random() * 256).toString(16).padStart(2, "0")).join("").toUpperCase();
}

async function mockChain(page: Page, guest: GuestRecord, balanceUqor = 2_000_000n): Promise<Chain> {
  const keys = await deriveGuest(guest.mnemonic);
  const guestKey = bytesToHex(keys.account.pqc.publicKey);
  const guestKem = bytesToHex(keys.keys.seal.mlkemPublicKey);
  const owner = guest.evm as Address;
  const state: Chain = { mldsa: false, kem: false, window: false, seq: 0, current: null, receipts: new Map(), broadcasts: [], evmCalls: [] };

  await page.route("**/qore-rest/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace(/^\/qore-rest/, "");
    if (path.startsWith("/cosmos/bank/v1beta1/balances/")) return json(route, { balances: [{ denom: "uqor", amount: balanceUqor.toString() }] });
    if (path.startsWith("/cosmos/auth/v1beta1/accounts/")) return json(route, { account: { account_number: "42", sequence: String(state.seq) } });
    if (path === "/qorechain/pqc/v1/protocol_features") return json(route, { features: [{ name: "pqc-sign-bytes-v2", enabled: true, known: true, staged: false }] });
    if (path.startsWith("/qorechain/pqc/v1/evm_window/")) return json(route, { found: state.window, live: state.window });
    if (path === "/cosmos/tx/v1beta1/txs") return json(route, { tx_responses: [{ txhash: randomHash() }] });
    if (path.startsWith("/cosmos/tx/v1beta1/txs/")) return json(route, { tx_response: { code: 0, txhash: path.split("/").pop(), raw_log: "" } });
    return json(route, { code: 5, message: "not mocked" }, 404);
  });

  await page.route("**/chain-rest/kem/**", async (route) => {
    const address = route.request().url().split("/").pop();
    const key = address === fixture.vendor.cosmos ? fixture.vendor.identityKem : address === guest.cosmos && state.kem ? guestKem : null;
    if (!key) return json(route, { found: false });
    return json(route, { found: true, key: { address, algorithm_id: 2, public_key: Buffer.from(key.slice(2), "hex").toString("base64") } });
  });

  await page.route("**/qore-rpc", async (route) => {
    const body = JSON.parse(route.request().postData() ?? "{}") as { id: number; method: string; params: { tx: string } };
    const text = Buffer.from(body.params.tx, "base64").toString("latin1");
    if (text.includes("MsgRegisterPQCKey")) {
      state.mldsa = true;
      state.broadcasts.push("register-mldsa");
    } else if (text.includes("MsgRegisterKEMKey")) {
      if (!Buffer.from(body.params.tx, "base64").includes(Buffer.from(guestKem.slice(2), "hex"))) throw new Error("the KEM registration does not carry the guest's key");
      state.kem = true;
      state.broadcasts.push("register-kem");
    } else if (text.includes("MsgOpenEVMWindow")) {
      state.window = true;
      state.broadcasts.push("open");
    } else if (text.includes("MsgCloseEVMWindow")) {
      state.window = false;
      state.broadcasts.push("close");
    } else state.broadcasts.push("other");
    state.seq += 1;
    return json(route, { jsonrpc: "2.0", id: body.id, result: { code: 0, hash: randomHash(), log: "" } });
  });

  const revert = (data: Hex) => ({ error: { code: 3, message: "execution reverted", data } });

  function call(to: string, data: Hex): { result?: unknown; error?: unknown } {
    if (to === PQC_STATUS) {
      const { args } = decodeFunctionData({ abi: pqcAbi, data });
      const who = String(args?.[0]).toLowerCase();
      if (who === fixture.vendor.evm) return { result: encodeFunctionResult({ abi: pqcAbi, functionName: "pqcKeyStatus", result: [true, 1, fixture.vendor.mldsaPublic as Hex, true] }) };
      if (who === owner && state.mldsa) return { result: encodeFunctionResult({ abi: pqcAbi, functionName: "pqcKeyStatus", result: [true, 1, guestKey, true] }) };
      return { result: encodeFunctionResult({ abi: pqcAbi, functionName: "pqcKeyStatus", result: [false, 0, "0x", false] }) };
    }
    if (to === DIRECTORY) {
      const decoded = decodeFunctionData({ abi: directoryAbi, data });
      const args = decoded.args as readonly unknown[];
      if (decoded.functionName === "current") {
        const current = String(args[0]).toLowerCase() === owner ? state.current : null;
        return { result: encodeFunctionResult({ abi: directoryAbi, functionName: "current", result: [current?.hash ?? `0x${"0".repeat(64)}`, current?.expiry ?? 0n, Boolean(current)] }) };
      }
      if (decoded.functionName === "signingMessage") {
        return { result: encodeFunctionResult({ abi: directoryAbi, functionName: "signingMessage", result: encodeBundle(DIRECTORY as Address, args[0] as Address, args[1] as Hex, args[2] as bigint) }) };
      }
      if (decoded.functionName === "publish") {
        if (!state.mldsa) return revert(encodeErrorResult({ abi: directoryAbi, errorName: "KeyNotRegistered", args: [owner] }));
        const ok = pqVerify(hexToBytes(guestKey), hexToBytes(encodeBundle(DIRECTORY as Address, owner, args[0] as Hex, args[1] as bigint)), hexToBytes(args[2] as Hex));
        return ok ? { result: "0x" } : revert(encodeErrorResult({ abi: directoryAbi, errorName: "SignatureInvalid" }));
      }
    }
    if (to === DELIVERY_RECEIPTS) {
      const decoded = decodeFunctionData({ abi: receiptsAbi, data });
      const args = decoded.args as readonly unknown[];
      const id = keccak256(`${args[0]}${String(args[1])}${args[2]}${String(args[3]).toLowerCase()}` as Hex);
      if (decoded.functionName === "receipt") {
        const submitter = state.receipts.get(id);
        return { result: encodeFunctionResult({ abi: receiptsAbi, functionName: "receipt", result: [submitter ?? "0x0000000000000000000000000000000000000000", submitter ? BigInt(NOW) : 0n] }) };
      }
      if (decoded.functionName === "record") {
        if (state.receipts.has(id)) return revert(encodeErrorResult({ abi: receiptsAbi, errorName: "AlreadyRecorded", args: [id] }));
        const recipient = String(args[3]).toLowerCase();
        const key = recipient === owner && state.mldsa ? guestKey : null;
        const ok = key && pqVerify(hexToBytes(key), hexToBytes(encodeReceipt(args[0] as Hex, args[1] as bigint, args[2] as Hex, args[3] as Address)), hexToBytes(args[4] as Hex));
        return ok ? { result: "0x" } : revert(encodeErrorResult({ abi: receiptsAbi, errorName: "SignatureInvalid" }));
      }
    }
    return { result: "0x" };
  }

  await page.route("https://evm-testnet.qore.host/**", async (route) => {
    const raw = JSON.parse(route.request().postData() ?? "{}");
    const requests = (Array.isArray(raw) ? raw : [raw]) as { id: number; method: string; params: unknown[] }[];
    const replies = requests.map((body) => {
      const reply = (value: { result?: unknown; error?: unknown }) => ({ jsonrpc: "2.0", id: body.id, ...value });
      switch (body.method) {
        case "eth_chainId":
          return reply({ result: toHex(9800) });
        case "eth_blockNumber":
          return reply({ result: "0x10" });
        case "eth_getBlockByNumber":
          return reply({ result: { number: "0x10", timestamp: toHex(NOW), baseFeePerGas: "0x1", hash: `0x${"1".repeat(64)}`, transactions: [] } });
        case "eth_gasPrice":
        case "eth_maxPriorityFeePerGas":
          return reply({ result: toHex(GAS_PRICE) });
        case "eth_estimateGas":
          return reply({ result: toHex(262_144) });
        case "eth_getTransactionCount":
          return reply({ result: toHex(state.seq) });
        case "eth_call": {
          const params = body.params[0] as { to: string; data: Hex };
          return reply(call(params.to.toLowerCase(), params.data));
        }
        case "eth_sendRawTransaction": {
          if (!state.window) return reply({ error: { code: -32000, message: "no live EVM window" } });
          const tx = parseTransaction(body.params[0] as Hex);
          const to = String(tx.to).toLowerCase();
          const outcome = call(to, tx.data as Hex);
          if (outcome.error) return reply({ error: { code: -32000, message: "would revert" } });
          if (to === DIRECTORY) {
            const decoded = decodeFunctionData({ abi: directoryAbi, data: tx.data as Hex });
            const args = decoded.args as readonly unknown[];
            state.current = { hash: args[0] as Hex, expiry: args[1] as bigint };
            state.evmCalls.push("publish");
          } else if (to === DELIVERY_RECEIPTS) {
            const decoded = decodeFunctionData({ abi: receiptsAbi, data: tx.data as Hex });
            const args = decoded.args as readonly unknown[];
            state.receipts.set(keccak256(`${args[0]}${String(args[1])}${args[2]}${String(args[3]).toLowerCase()}` as Hex), owner);
            state.evmCalls.push("record");
          }
          state.seq += 1;
          return reply({ result: keccak256(body.params[0] as Hex) });
        }
        case "eth_getTransactionReceipt":
          return reply({
            result: {
              status: "0x1",
              gasUsed: "0x3c000",
              cumulativeGasUsed: "0x3c000",
              effectiveGasPrice: toHex(GAS_PRICE),
              blockNumber: "0x10",
              blockHash: `0x${"1".repeat(64)}`,
              transactionHash: body.params[0],
              transactionIndex: "0x0",
              from: owner,
              to: DIRECTORY,
              logs: [],
              logsBloom: `0x${"0".repeat(512)}`,
              contractAddress: null,
              type: "0x2",
            },
          });
        default:
          return reply({ result: null });
      }
    });
    return json(route, Array.isArray(raw) ? replies : replies[0]);
  });
  return state;
}

async function seed(page: Page, record: GuestRecord) {
  await page.addInitScript(
    ([key, value]) => {
      if (!window.localStorage.getItem(key)) window.localStorage.setItem(key, value);
    },
    [STORAGE_KEY, JSON.stringify(record)] as const,
  );
}

test("a visitor creates a guest account, sees its qor1 address and every cost, and can forget it", async ({ page }) => {
  await page.route("**/qore-rest/**", (route) => json(route, { balances: [] }));
  await page.route("**/chain-rest/kem/**", (route) => json(route, { found: false }));
  await page.route("https://evm-testnet.qore.host/**", async (route) => {
    const body = JSON.parse(route.request().postData() ?? "{}") as { id: number; method: string; params: { to?: string; data?: Hex }[] };
    let result: unknown = null;
    if (body.method === "eth_getBlockByNumber") result = { timestamp: toHex(NOW) };
    if (body.method === "eth_call") {
      const to = String(body.params[0].to).toLowerCase();
      result =
        to === PQC_STATUS
          ? encodeFunctionResult({ abi: pqcAbi, functionName: "pqcKeyStatus", result: [false, 0, "0x", false] })
          : encodeFunctionResult({ abi: directoryAbi, functionName: "current", result: [`0x${"0".repeat(64)}`, 0n, false] });
    }
    return json(route, { jsonrpc: "2.0", id: body.id, result });
  });
  await page.goto("/app/try/live");
  await expect(page.getByRole("heading", { name: "Do it for real." })).toBeVisible();
  await expect(page.getByTestId("live-warning")).toContainText("Real transactions on QoreChain Diana testnet");
  await page.getByRole("button", { name: "Create a guest account" }).click();
  await expect(page.getByTestId("guest-cosmos")).toHaveText(/^qor1[02-9ac-hj-np-z]{38}$/, { timeout: 20_000 });
  await expect(page.getByTestId("balance")).toHaveText("0 QOR");
  await expect(page.getByTestId("needed")).toHaveText("1.48 QOR");
  await expect(page.getByTestId("cost-publish")).toContainText("Costs about 0.393 QOR (up to 0.56 QOR)");
  await expect(page.getByTestId("qorex-limits")).toContainText("cannot sign Courier's ML-DSA-87");
  await expect(page.getByTestId("qorex-fund")).toBeDisabled();
  const stored = await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY);
  expect(stored).toContain('"mnemonic"');
  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Forget this account" }).click();
  await expect(page.getByRole("button", { name: "Create a guest account" })).toBeVisible();
  expect(await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY)).toBeNull();
});

test("the full guest run: register, publish, a lying relay refused, receive, and record a receipt", async ({ page }) => {
  test.setTimeout(120_000);
  const record = await createGuest();
  await seed(page, record);
  const chain = await mockChain(page, record);
  await page.goto("/app/try/live");
  await expect(page.getByTestId("guest-cosmos")).toHaveText(record.cosmos);
  await expect(page.getByTestId("balance")).toHaveText("2 QOR");

  await page.getByRole("button", { name: "Register your ML-DSA-87 key with proof of possession" }).click();
  await expect(page.getByTestId("tx-list")).toContainText("Register ML-DSA-87 key (proof of possession)", { timeout: 30_000 });
  await page.getByRole("button", { name: "Register your ML-KEM-1024 identity key" }).click();
  await expect(page.getByTestId("tx-list")).toContainText("Register ML-KEM-1024 identity key", { timeout: 30_000 });
  await expect(page.getByTestId("key-state")).toContainText("ML-KEM-1024 registered");

  await page.getByRole("button", { name: "Publish my bundle" }).click();
  await expect(page.getByTestId("refusal-line").first()).toContainText("refused SignatureInvalid (as the contract must)", { timeout: 30_000 });
  await expect(page.getByTestId("current")).toContainText("live until", { timeout: 30_000 });
  await expect(page.getByTestId("tx-list")).toContainText("PrekeyDirectory.publish");
  await expect(page.getByTestId("tx-list")).toContainText("Close scoped EVM window (PrekeyDirectory)");

  await page.getByRole("radio", { name: "Lying: swap my bundle" }).click();
  await page.getByRole("button", { name: "Vendor seals INV-0042 to me" }).click();
  await expect(page.getByTestId("exchange-refused")).toContainText("Refused BUNDLE_HASH");
  await page.getByRole("radio", { name: "Lying: swap my card key" }).click();
  await page.getByRole("button", { name: "Vendor seals INV-0042 to me" }).click();
  await expect(page.getByTestId("exchange-refused")).toContainText("Refused CARD");

  await page.getByRole("radio", { name: "Honest relay" }).click();
  await page.getByRole("button", { name: "Vendor seals INV-0042 to me" }).click();
  await expect(page.getByTestId("guest-lines")).toContainText('"invoiceId":"INV-0042"', { timeout: 20_000 });
  await expect(page.getByTestId("guest-lines")).toContainText("One-time entry 0's secrets were wiped");
  await expect(page.getByTestId("delivery")).toContainText("one-time entry 0");

  await page.getByRole("button", { name: "Sign and record my receipt" }).click();
  await expect(page.getByTestId("stored")).toContainText(`submitter ${record.evm}`, { timeout: 30_000 });
  await expect(page.getByTestId("refusal-line").filter({ hasText: "flipped signature byte" })).toHaveCount(2);
  await expect(page.getByTestId("refusal-line").filter({ hasText: "recorded again" })).toContainText("refused AlreadyRecorded (as the contract must)");
  await expect(page.getByTestId("tx-list")).toContainText("DeliveryReceipts.record");

  expect(chain.broadcasts).toEqual(["register-mldsa", "register-kem", "open", "close", "open", "close"]);
  expect(chain.evmCalls).toEqual(["publish", "record"]);
  const saved = JSON.parse((await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY)) ?? "{}") as GuestRecord;
  expect(saved.txs).toHaveLength(8);
  expect(saved.bundle?.used).toEqual([0]);
  expect(saved.done).toMatchObject({ "register-mldsa": true, "register-kem": true, publish: true, receipt: true });
});

test("the live page fits at 390px with a full run on screen, and /app/try links to it", async ({ page }) => {
  test.setTimeout(120_000);
  const record = await createGuest();
  await seed(page, record);
  await mockChain(page, record);
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/app/try");
  await page.getByTestId("live-link").click();
  await expect(page).toHaveURL(/\/app\/try\/live$/);
  await expect(page.getByTestId("balance")).toHaveText("2 QOR");
  await page.getByRole("button", { name: "Register your ML-DSA-87 key with proof of possession" }).click();
  await expect(page.getByTestId("tx-list")).toContainText("Register ML-DSA-87", { timeout: 30_000 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
