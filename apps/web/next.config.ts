import type { NextConfig } from "next";

const scriptSrc = ["'self'", "'unsafe-inline'", process.env.NODE_ENV === "development" ? "'unsafe-eval'" : ""]
  .filter(Boolean)
  .join(" ");

const csp = [
  "default-src 'self'",
  `script-src ${scriptSrc}`,
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data:",
  // @qorechain/pqc 0.2.3 verifies in JavaScript. It does not load WebAssembly.
  "connect-src 'self' https://evm-testnet.qore.host",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

/**
 * The one QoreChain REST route the browser needs: the ML-KEM-1024 key registry, for a qor1 address.
 * The REST API sends no CORS headers, so /app/try reads it through this same-origin rewrite. It is a
 * read-only path: no other REST route is exposed, no key or token is held, and the upstream serves GET only.
 */
const QORE_REST = "https://api-testnet.qore.host";
const QOR_ADDRESS = "qor1[02-9ac-hj-np-z]{38}";

/**
 * /app/try/live (the guest run) also needs, for the guest's own qor1 address only:
 *  - reads: the account (number and sequence), its uqor balance, its PQC status, its EVM window, the
 *    protocol features (sign-bytes version), and a transaction by hash or by EVM hash (for receipts and
 *    explorer links);
 *  - one write: POST /qore-rpc, which forwards a JSON-RPC body (the page sends only broadcast_tx_sync of a
 *    transaction the guest signed in the browser) to the public Tendermint RPC.
 * The server adds no key, no token and no funds; it is the same public node a CLI talks to.
 * Pattern from Haven Escrow's practice desk (haven/escrow/apps/web/next.config.ts).
 */
const TX_HASH = "[0-9A-Fa-f]{64}";

const nextConfig: NextConfig = {
  agentRules: false,
  turbopack: { root: process.cwd() },
  async rewrites() {
    return [
      { source: `/chain-rest/kem/:address(${QOR_ADDRESS})`, destination: `${QORE_REST}/qorechain/pqc/v1/kem/:address` },
      { source: `/qore-rest/cosmos/auth/v1beta1/accounts/:address(${QOR_ADDRESS})`, destination: `${QORE_REST}/cosmos/auth/v1beta1/accounts/:address` },
      { source: `/qore-rest/cosmos/bank/v1beta1/balances/:address(${QOR_ADDRESS})`, destination: `${QORE_REST}/cosmos/bank/v1beta1/balances/:address` },
      { source: `/qore-rest/qorechain/pqc/v1/account/:address(${QOR_ADDRESS})`, destination: `${QORE_REST}/qorechain/pqc/v1/account/:address` },
      { source: `/qore-rest/qorechain/pqc/v1/evm_window/:address(${QOR_ADDRESS})`, destination: `${QORE_REST}/qorechain/pqc/v1/evm_window/:address` },
      { source: "/qore-rest/qorechain/pqc/v1/protocol_features", destination: `${QORE_REST}/qorechain/pqc/v1/protocol_features` },
      { source: `/qore-rest/cosmos/tx/v1beta1/txs/:hash(${TX_HASH})`, destination: `${QORE_REST}/cosmos/tx/v1beta1/txs/:hash` },
      { source: "/qore-rest/cosmos/tx/v1beta1/txs", destination: `${QORE_REST}/cosmos/tx/v1beta1/txs` },
      { source: "/qore-rest/cosmos/upgrade/v1beta1/applied_plan/:name([a-z0-9.-]{1,40})", destination: `${QORE_REST}/cosmos/upgrade/v1beta1/applied_plan/:name` },
      { source: "/qore-rpc", destination: "https://rpc-testnet.qore.host/" },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
