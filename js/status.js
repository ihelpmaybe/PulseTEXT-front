const INTERNET_MONEY_URL = "https://internetmoney.io/";

/** Where callers can get onto PulseChain / pick up PLS. */
export const PULSECHAIN_PLACES = [
  { label: "Bridge", href: "https://bridge.pulsechain.com/" },
  { label: "PulseX", href: "https://app.pulsex.com/" },
  { label: "ChangeNOW", href: "https://changenow.io/currencies/pulse" },
  {
    label: "Getting started",
    href: "https://go.pulsechain.wiki/getting-started/getting-started",
  },
];

function appendLinkedPlaces(el, places) {
  places.forEach((p, i) => {
    if (i) el.append(document.createTextNode(" · "));
    const a = document.createElement("a");
    a.href = p.href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = p.label;
    el.append(a);
  });
}

/** Status text; turns wallet / PulseChain help into real links. */
export function setStatusMessage(el, message) {
  if (!el) return;
  const msg = String(message ?? "");
  if (/no wallet found/i.test(msg) && /internet money/i.test(msg)) {
    el.replaceChildren();
    el.append(document.createTextNode("No wallet found. Get "));
    const a = document.createElement("a");
    a.href = INTERNET_MONEY_URL;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = "Internet Money";
    el.append(a);
    el.append(document.createTextNode(", then come back."));
    return;
  }
  if (
    /need pulsechain/i.test(msg) ||
    /need pls/i.test(msg) ||
    /could not add pulsechain/i.test(msg) ||
    /unrecognized chain|unknown chain|not added|4902/i.test(msg)
  ) {
    el.replaceChildren();
    el.append(document.createTextNode("Need PulseChain / PLS? "));
    appendLinkedPlaces(el, PULSECHAIN_PLACES);
    el.append(document.createTextNode(" — then come back."));
    return;
  }
  el.textContent = msg;
}
