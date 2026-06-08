import crypto from "crypto";
import { importJWK, SignJWT } from "jose";

const COINBASE_COMMERCE_URL = "https://api.commerce.coinbase.com";
const COINBASE_BUSINESS_HOST = "business.coinbase.com";

type Plan = "monthly" | "yearly";
type CryptoProvider = "business" | "commerce";

interface CoinbaseCharge {
  id: string;
  code: string;
  hosted_url: string;
  timeline?: Array<{ status: string }>;
  metadata?: {
    userId?: string;
    plan?: Plan;
  };
}

interface CoinbaseCheckout {
  id: string;
  url: string;
  status?: string;
  metadata?: {
    userId?: string;
    plan?: Plan;
    email?: string;
  };
}

function getPlanAmount(plan: Plan) {
  return plan === "monthly" ? "500.00" : "3000.00";
}

function getCryptoProvider(): CryptoProvider {
  if (process.env.COINBASE_CRYPTO_PROVIDER === "commerce") return "commerce";
  return "business";
}

function getBusinessCheckoutPath() {
  const env =
    process.env.COINBASE_BUSINESS_ENV ||
    (process.env.NODE_ENV === "production" ? "production" : "sandbox");

  return env === "production" ? "/api/v1/checkouts" : "/sandbox/api/v1/checkouts";
}

function getBusinessCheckoutUrl(path = getBusinessCheckoutPath()) {
  return `https://${COINBASE_BUSINESS_HOST}${path}`;
}

function normalizePrivateKey(value: string) {
  return value.replace(/\\n/g, "\n");
}

function parseCoinbaseBusinessKeyJson() {
  const value =
    process.env.COINBASE_BUSINESS_API_KEY_JSON ||
    (process.env.COINBASE_BUSINESS_API_KEY_SECRET?.trim().startsWith("{")
      ? process.env.COINBASE_BUSINESS_API_KEY_SECRET
      : "");

  if (!value) return null;

  try {
    return JSON.parse(normalizePrivateKey(value)) as {
      name?: string;
      privateKey?: string;
      private_key?: string;
    };
  } catch {
    return null;
  }
}

function normalizeCoinbaseResourcePart(value: string | undefined, prefix: string) {
  if (!value) return undefined;

  const normalized = value.trim().replace(/^\/+|\/+$/g, "");
  if (!normalized) return undefined;
  if (normalized.startsWith(`${prefix}/`)) return normalized.slice(prefix.length + 1);
  return normalized;
}

function getBusinessApiKeyName() {
  const keyJson = parseCoinbaseBusinessKeyJson();
  const explicitName = process.env.COINBASE_BUSINESS_API_KEY_NAME || keyJson?.name;
  if (explicitName?.startsWith("organizations/") && explicitName.includes("/apiKeys/")) {
    return explicitName;
  }

  const organizationId = normalizeCoinbaseResourcePart(
    process.env.COINBASE_BUSINESS_ORGANIZATION_ID ||
      (explicitName?.startsWith("organizations/") ? explicitName : undefined),
    "organizations"
  );
  const keyId = normalizeCoinbaseResourcePart(
    process.env.COINBASE_BUSINESS_API_KEY_ID ||
      (explicitName?.startsWith("apiKeys/") ? explicitName : undefined),
    "apiKeys"
  );

  if (organizationId && keyId) {
    return `organizations/${organizationId}/apiKeys/${keyId}`;
  }

  return explicitName;
}

function getBusinessApiKeySecret() {
  const keyJson = parseCoinbaseBusinessKeyJson();
  return (
    keyJson?.privateKey ||
    keyJson?.private_key ||
    process.env.COINBASE_BUSINESS_PRIVATE_KEY ||
    process.env.COINBASE_BUSINESS_API_KEY_SECRET
  );
}

export function getCoinbaseBusinessConfigError() {
  const keyName = getBusinessApiKeyName();
  const keySecret = getBusinessApiKeySecret();

  if (!keyName?.startsWith("organizations/") || !keyName.includes("/apiKeys/")) {
    return "Set COINBASE_BUSINESS_API_KEY_NAME to organizations/{org_id}/apiKeys/{key_id}, or set COINBASE_BUSINESS_ORGANIZATION_ID plus COINBASE_BUSINESS_API_KEY_ID.";
  }

  if (!keySecret) {
    return "Coinbase private key is missing. Set COINBASE_BUSINESS_API_KEY_SECRET, COINBASE_BUSINESS_PRIVATE_KEY, or COINBASE_BUSINESS_API_KEY_JSON.";
  }

  if (!normalizePrivateKey(keySecret).includes("BEGIN") && !/^[A-Za-z0-9+/=]+$/.test(keySecret)) {
    return "Coinbase private key must be the full privateKey from Coinbase's API key JSON.";
  }

  return null;
}

function toBase64Url(value: Buffer) {
  return value
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

async function createSigningKeyFromEnv(value: string) {
  const normalized = normalizePrivateKey(value).trim();

  if (normalized.includes("BEGIN")) {
    return {
      alg: "ES256",
      key: crypto.createPrivateKey(normalized),
    };
  }

  const raw = Buffer.from(normalized, "base64");

  try {
    return {
      alg: "ES256",
      key: crypto.createPrivateKey({ key: raw, format: "der", type: "pkcs8" }),
    };
  } catch {
    try {
      return {
        alg: "ES256",
        key: crypto.createPrivateKey({ key: raw, format: "der", type: "sec1" }),
      };
    } catch {
      if (raw.length !== 64) {
        throw new Error(
          "Coinbase private key is not valid PEM, DER, or 64-byte Ed25519 raw key."
        );
      }

      return {
        alg: "EdDSA",
        key: await importJWK(
          {
            kty: "OKP",
            crv: "Ed25519",
            d: toBase64Url(raw.subarray(0, 32)),
            x: toBase64Url(raw.subarray(32, 64)),
          },
          "EdDSA"
        ),
      };
    }
  }
}

async function createBusinessJwt(method: string, path: string) {
  const keyName = getBusinessApiKeyName();
  const keySecret = getBusinessApiKeySecret();

  if (!keyName || !keySecret) return null;

  const signingKey = await createSigningKeyFromEnv(keySecret);
  const now = Math.floor(Date.now() / 1000);
  const uri = `${method.toUpperCase()} ${COINBASE_BUSINESS_HOST}${path}`;

  return new SignJWT({
    sub: keyName,
    iss: "cdp",
    nbf: now,
    exp: now + 120,
    uri,
  })
    .setProtectedHeader({
      alg: signingKey.alg,
      kid: keyName,
      nonce: crypto.randomBytes(16).toString("hex"),
    })
    .sign(signingKey.key);
}

function getCoinbaseHeaders() {
  const apiKey = process.env.COINBASE_COMMERCE_API_KEY;

  if (!apiKey) return null;

  return {
    "Content-Type": "application/json",
    "X-CC-Api-Key": apiKey,
    "X-CC-Version": "2018-03-22",
  };
}

export function hasCryptoPaymentConfig() {
  if (getCryptoProvider() === "commerce") {
    return Boolean(process.env.COINBASE_COMMERCE_API_KEY);
  }

  return getCoinbaseBusinessConfigError() === null;
}

export function getQrCodeUrl(data: string) {
  const params = new URLSearchParams({
    size: "240x240",
    data,
  });

  return `https://api.qrserver.com/v1/create-qr-code/?${params}`;
}

export async function createCoinbaseCharge(plan: Plan, userId: string, email: string) {
  if (getCryptoProvider() === "business") {
    return createCoinbaseBusinessCheckout(plan, userId, email);
  }

  const headers = getCoinbaseHeaders();
  if (!headers) return null;

  const res = await fetch(`${COINBASE_COMMERCE_URL}/charges`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      name: `AI Tradeify ${plan === "monthly" ? "Monthly" : "Yearly"} Plan`,
      description: "AI Tradeify subscription access",
      pricing_type: "fixed_price",
      local_price: {
        amount: getPlanAmount(plan),
        currency: "USD",
      },
      metadata: {
        userId,
        plan,
        email,
      },
      redirect_url: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/dashboard?payment=success`,
      cancel_url: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/register?cancelled=true`,
    }),
  });

  if (!res.ok) {
    const responseText = await res.text().catch(() => "");
    throw new Error(
      `Coinbase Commerce charge failed with ${res.status}${
        responseText ? `: ${responseText}` : ""
      }`
    );
  }

  const json = (await res.json()) as { data: CoinbaseCharge };
  const charge = json.data;

  return {
    chargeId: charge.id,
    chargeCode: charge.code,
    hostedUrl: charge.hosted_url,
    qrCodeUrl: getQrCodeUrl(charge.hosted_url),
  };
}

async function createCoinbaseBusinessCheckout(plan: Plan, userId: string, email: string) {
  const path = getBusinessCheckoutPath();
  const token = await createBusinessJwt("POST", path);
  const currency = process.env.COINBASE_BUSINESS_CURRENCY || "USDC";

  if (!token) return null;

  const res = await fetch(getBusinessCheckoutUrl(path), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: getPlanAmount(plan),
      currency,
      description: `AI Tradeify ${plan === "monthly" ? "Monthly" : "Yearly"} Plan`,
      metadata: {
        userId,
        plan,
        email,
      },
      successRedirectUrl: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/dashboard?payment=success`,
      failRedirectUrl: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/register?cancelled=true`,
      expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
    }),
  });

  if (!res.ok) {
    const responseText = await res.text().catch(() => "");
    throw new Error(
      `Coinbase Business checkout failed with ${res.status}${
        responseText ? `: ${responseText}` : ""
      }`
    );
  }

  const checkout = (await res.json()) as CoinbaseCheckout;

  return {
    chargeId: checkout.id,
    chargeCode: checkout.id,
    hostedUrl: checkout.url,
    qrCodeUrl: getQrCodeUrl(checkout.url),
  };
}

export async function getCoinbaseCharge(chargeIdOrCode: string) {
  if (getCryptoProvider() === "business") {
    return getCoinbaseBusinessCheckout(chargeIdOrCode);
  }

  const headers = getCoinbaseHeaders();
  if (!headers) return null;

  const res = await fetch(`${COINBASE_COMMERCE_URL}/charges/${chargeIdOrCode}`, {
    headers,
    cache: "no-store",
  });

  if (!res.ok) return null;

  const json = (await res.json()) as { data: CoinbaseCharge };
  return json.data;
}

async function getCoinbaseBusinessCheckout(checkoutId: string) {
  const path = `${getBusinessCheckoutPath()}/${checkoutId}`;
  const token = await createBusinessJwt("GET", path);

  if (!token) return null;

  const res = await fetch(getBusinessCheckoutUrl(path), {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });

  if (!res.ok) return null;

  return (await res.json()) as CoinbaseCheckout;
}

export function isCoinbaseChargeConfirmed(charge: CoinbaseCharge | CoinbaseCheckout | null) {
  if (charge && "status" in charge && charge.status) {
    return charge.status.toUpperCase() === "COMPLETED";
  }

  if (!charge || !("timeline" in charge)) {
    return false;
  }

  return Boolean(
    charge.timeline?.some((entry) =>
      ["COMPLETED", "CONFIRMED", "RESOLVED"].includes(entry.status.toUpperCase())
    )
  );
}

export function verifyCoinbaseWebhookSignature(rawBody: string, signature: string | null) {
  const secret = process.env.COINBASE_COMMERCE_WEBHOOK_SECRET;

  if (!secret || !signature) return false;

  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const signatureBuffer = Buffer.from(signature, "hex");
  const expectedBuffer = Buffer.from(expected, "hex");

  return (
    signatureBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(signatureBuffer, expectedBuffer)
  );
}
