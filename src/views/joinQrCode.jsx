// View component: the QR code a phone scans to open the join screen with the room code filled in.
// react-qrcode-logo draws it on a canvas. Its "fluid" style rounds each square only where no neighbour touches it.
import { QRCode } from "react-qrcode-logo";

// The address a phone opens after scanning: this same site, on the join screen with the code filled in.
function joinUrl(code) {
  return new URL("/play/join?code=" + code, window.location.href).href;
}

// A canvas can't read var(--color-ink), so the colours come from the tokens on the page, as controllerView.jsx does.
function tokenColour(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export function JoinQrCode(props) {
  // A canvas has no title, so the wrapper carries the description. The room tests read the code from it.
  return (
    <div className="join-qr-code" role="img" aria-label={"QR code that opens the join screen for room " + props.code}>
      {/* The live address gives 29 squares across, so 580 makes each one 20 pixels before CSS scales it. */}
      <QRCode id="join-qr-code" value={joinUrl(props.code)} ecLevel="M" size={580} quietZone={0} qrStyle="fluid"
        eyeRadius={{ outer: 35, inner: 10 }} fgColor={tokenColour("--color-ink")} bgColor={tokenColour("--color-surface")}
        style={{ display: "block", width: "100%", height: "auto" }} />
    </div>
  );
}
