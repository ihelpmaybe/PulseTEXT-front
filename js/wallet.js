/** PulseChain switch + wallet connect (injected or demo). */

export function createWalletApi({
  PULSECHAIN,
  PULSECHAIN_ADD,
  NO_WALLET_MSG,
  NEED_PULSECHAIN_MSG,
  createWalletClient,
  createPublicClient,
  custom,
  http,
  getAddress,
  loadOrCreateDemoAccount,
  api,
  setStatusMessage,
  paintWallet,
  markSent,
  getState,
  setState,
  els,
}) {
  async function ensurePulseChain() {
    const eth = window.ethereum;
    if (!eth) throw new Error(NO_WALLET_MSG);
    const chainId = await eth.request({ method: "eth_chainId" });
    if (parseInt(chainId, 16) === 369) return;
    try {
      await eth.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: PULSECHAIN_ADD.chainId }],
      });
    } catch (err) {
      const missing =
        err?.code === 4902 ||
        /unrecognized|not added|unknown chain/i.test(String(err?.message || ""));
      if (!missing) {
        const rejected =
          err?.code === 4001 ||
          /reject|denied|cancel/i.test(String(err?.message || ""));
        throw new Error(
          rejected ? NEED_PULSECHAIN_MSG : err?.message || NEED_PULSECHAIN_MSG,
        );
      }
      try {
        await eth.request({
          method: "wallet_addEthereumChain",
          params: [PULSECHAIN_ADD],
        });
      } catch (addErr) {
        throw new Error(addErr?.message || NEED_PULSECHAIN_MSG);
      }
    }
  }

  async function addPulseChainFromHowto() {
    const status = els.addPulseChainStatus;
    setStatusMessage(status, "Check your wallet…");
    try {
      const state = getState();
      if (state.emulate && !window.ethereum) {
        setStatusMessage(status, "Demo mode — PulseChain is already on");
        return;
      }
      if (!window.ethereum) throw new Error(NO_WALLET_MSG);
      try {
        await window.ethereum.request({ method: "eth_requestAccounts" });
      } catch {
        /* some wallets allow add-chain without unlocking first */
      }
      await ensurePulseChain();
      setStatusMessage(status, "PulseChain is in your wallet");
    } catch (err) {
      setStatusMessage(status, err?.message || NEED_PULSECHAIN_MSG);
    }
  }

  async function connectDemo() {
    const account = loadOrCreateDemoAccount();
    setState({
      account,
      address: account.address,
      walletClient: createWalletClient({
        account,
        chain: PULSECHAIN,
        transport: http("https://rpc.pulsechain.com"),
      }),
    });
    await api("/v1/emulate/faucet", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ address: getState().address }),
    });
    paintWallet();
    markSent();
  }

  async function connectInjected() {
    await ensurePulseChain();
    const eth = window.ethereum;
    const accounts = await eth.request({ method: "eth_requestAccounts" });
    const address = getAddress(accounts[0]);
    setState({
      address,
      walletClient: createWalletClient({
        account: address,
        chain: PULSECHAIN,
        transport: custom(eth),
      }),
      publicClient: createPublicClient({
        chain: PULSECHAIN,
        transport: custom(eth),
      }),
    });
    paintWallet();
  }

  async function connect() {
    if (getState().emulate) await connectDemo();
    else await connectInjected();
    try {
      window.IHMB?.hit?.("pulsetext", "connect");
    } catch {
      /* visit pixel optional */
    }
  }

  return { ensurePulseChain, addPulseChainFromHowto, connect };
}
