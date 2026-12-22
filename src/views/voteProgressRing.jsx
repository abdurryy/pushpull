// View: the shared circular progress drawing for voting and the round intro.
export function VoteProgressRing({ share, stillShare = share, children }) {
  return (
    <span className="tv-result-clock" style={{ "--share": share, "--share-by-second": stillShare }}>
      <svg viewBox="0 0 64 64" fill="none" strokeWidth="5" strokeLinecap="round" aria-hidden="true">
        <circle className="tv-result-track" cx="32" cy="32" r="28" />
        <circle visibility={share > 0 ? undefined : "hidden"} className="tv-result-arc" cx="32" cy="32" r="28" pathLength="1" transform="rotate(-90 32 32)" />
      </svg>
      {children}
    </span>
  );
}
