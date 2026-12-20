/**
 * Authorized top-up provider adapter.
 *
 * Do not enable fulfillment until you have a contract/account and API
 * documentation from a provider authorized to sell PUBG MOBILE UC.
 * Provider request formats differ; implement this function to match
 * the provider's documented API and verify its response/signature.
 */
async function fulfillPaidOrder(order) {
  if (process.env.FULFILLMENT_ENABLED !== "true") {
    console.warn(`Order ${order.id} paid; fulfillment is disabled and needs review.`);
    return { ok: false };
  }

  if (!process.env.TOPUP_PROVIDER_URL || !process.env.TOPUP_PROVIDER_API_KEY) {
    throw new Error("Top-up provider credentials are missing.");
  }

  // Intentionally fail closed. Add the provider-specific authenticated request
  // here only after its official API contract is supplied and reviewed.
  throw new Error("Provider adapter is not implemented. Add your authorized provider API integration.");
}

module.exports = { fulfillPaidOrder };
