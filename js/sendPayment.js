/** Tip payment on PulseChain (or emulate deposit). */

export async function sendPayment(quote, commit, ctx) {
  const {
    state,
    els,
    api,
    getAddress,
    encodeFunctionData,
    concat,
    createPublicClient,
    http,
    PULSECHAIN,
    NATIVE,
    ERC20_ABI,
    ensurePulseChain,
  } = ctx;

  const assetAddr = getAddress(quote.expectedAsset);
  const amount = BigInt(quote.expectedAmountRaw);
  if (amount <= 0n) throw new Error("Invalid tip quote");
  if (!commit) throw new Error("Missing line commit");

  if (state.emulate) {
    els.speakStatus.textContent = "Sending payment…";
    const paid = await api("/v1/emulate/deposit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        fromAddress: state.address,
        asset: assetAddr,
        amountRaw: amount.toString(),
        commit,
      }),
    });
    return { txHash: paid.txHash, creditUsd: paid.creditUsd };
  }

  // Re-check immediately before send — wallet may have switched after connect.
  if (typeof ensurePulseChain === "function") {
    await ensurePulseChain();
  }

  const treasury = getAddress(state.treasury);
  els.speakStatus.textContent = "Confirm payment in wallet…";
  let txHash;
  if (assetAddr.toLowerCase() === NATIVE) {
    txHash = await state.walletClient.sendTransaction({
      to: treasury,
      value: amount,
      data: commit,
      account: state.address,
      chain: PULSECHAIN,
    });
  } else {
    txHash = await state.walletClient.sendTransaction({
      to: assetAddr,
      data: concat([
        encodeFunctionData({
          abi: ERC20_ABI,
          functionName: "transfer",
          args: [treasury, amount],
        }),
        commit,
      ]),
      account: state.address,
      chain: PULSECHAIN,
    });
  }
  els.speakStatus.textContent = `Payment ${txHash.slice(0, 10)}… confirming`;
  const confirmClient = createPublicClient({
    chain: PULSECHAIN,
    transport: http("https://rpc.pulsechain.com"),
  });
  let confirmed = false;
  try {
    const receipt = await confirmClient.waitForTransactionReceipt({
      hash: txHash,
      timeout: 120_000,
      pollingInterval: 2_000,
    });
    if (receipt?.status === "reverted") {
      throw new Error("Payment reverted on PulseChain");
    }
    confirmed = receipt?.status === "success";
  } catch (err) {
    if (/reverted/i.test(String(err?.message || err))) throw err;
    for (let i = 0; i < 8 && !confirmed; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      const late = await confirmClient
        .getTransactionReceipt({ hash: txHash })
        .catch(() => null);
      if (late?.status === "reverted") {
        throw new Error("Payment reverted on PulseChain");
      }
      if (late?.status === "success") confirmed = true;
    }
    if (!confirmed) {
      els.speakStatus.textContent =
        `Payment sent ${txHash.slice(0, 10)}… finishing with host`;
    }
  }
  try {
    const paid = await api("/v1/deposit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        txHash,
        fromAddress: state.address,
        asset: assetAddr,
        amountRaw: amount.toString(),
        logIndex: 0,
      }),
    });
    return { txHash, creditUsd: paid.creditUsd, confirmed };
  } catch {
    return { txHash, creditUsd: null, confirmed };
  }
}
