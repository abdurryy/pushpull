// View: a phone screen to choose on, with a heading, whole cards to tap and one status line under them (#641).
import { useId } from "react";
import { Stays, StaysFace } from "./screenChange.jsx";
import "./controllerChoice.css";
import "./teamChip.css";

// "You" first in ink, then the others in their team's colour. A teammate on your own coloured card is white.
function Voters({ voters, voterId, team, selected }) {
  const ownFirst = [...voters].sort(function youFirstCB(first, second) {
    return Number(second.id === voterId) - Number(first.id === voterId);
  });

  return (
    <span className="controller-choice-voters" aria-hidden="true">
      {ownFirst.map(function voterCB(voter) {
        const you = voter.id === voterId;
        let look = "team-chip-" + voter.team;
        if (selected && voter.team === team) look = "controller-choice-mate";
        if (you) look = "controller-choice-you";
        return <span key={voter.id} className={"team-chip " + look}>{you ? "You" : voter.name}</span>;
      })}
    </span>
  );
}

function voterNames(voters, voterId) {
  return voters.map(function nameCB(voter) { return voter.id === voterId ? "You" : voter.name; }).join(", ");
}

// The first and the last card keep their names on every screen, so two teams can turn into three modes.
function cardName(index, count) {
  if (index === 0) return "card-first";
  return index === count - 1 ? "card-last" : "card-" + index;
}

// aside sits under the heading upright and beside it sideways. children take the place of the cards.
export function ControllerChoice({
  heading, line, aside, options = [], team, voterId, status, error, action, onPick, slideHandlers, children,
}) {
  const titleId = useId();
  const votes = options.filter(function hasVotersCB({ voters }) { return voters?.length; });

  return (
    <section className="controller-choice" aria-labelledby={titleId}>
      <header className="controller-choice-heading">
        <h1 id={titleId}>{heading}</h1>
        {line && <p>{line}</p>}
        {aside && <div className="controller-choice-aside">{aside}</div>}
      </header>
      {children}
      {options.length > 0 && (
        <div className="controller-choice-cards" data-count={options.length} role="group" aria-labelledby={titleId} {...slideHandlers}>
          {/* "I'm ready" fills this space. It turns into this empty layer, so the cards under it take taps at once. */}
          <Stays name="cards"><span className="controller-choice-layer" /></Stays>
          {options.map(function optionCB(option, index) {
            const { id, label, detail, note, icon, voters = [], selected = false, disabled, full, content } = option;
            const descriptionId = titleId + "-" + id;
            const corner = selected ? "check_circle" : icon;
            // Pick a side already has the team's strong colour in its snake, so its chosen card is the soft one.
            const look = content ? "seat" : "vote";
            return (
              <Stays key={id} name={"tile-" + label}>
                <button type="button" className="controller-choice-card" value={id}
                  aria-label={label} aria-describedby={descriptionId} aria-pressed={selected}
                  disabled={disabled} data-full={full} data-look={look} data-team={team} onClick={onPick}>
                  <StaysFace name={cardName(index, options.length)} className="controller-choice-face">
                    <span className="controller-choice-card-heading">
                      <Stays name={"title-" + label} kind="text"><span>{label}</span></Stays>
                      {corner && <span className="icon" translate="no" aria-hidden="true">{corner}</span>}
                      {!corner && note && <span className="controller-choice-card-note">{note}</span>}
                    </span>
                    {detail && <span className="controller-choice-card-detail">{detail}</span>}
                    {content}
                    {voters.length > 0 && <Voters voters={voters} voterId={voterId} team={team} selected={selected} />}
                  </StaysFace>
                  <span id={descriptionId} className="visually-hidden">
                    {option.description ?? [detail, voterNames(voters, voterId)].filter(Boolean).join(" ")}
                  </span>
                </button>
              </Stays>
            );
          })}
        </div>
      )}
      <footer className="controller-choice-footer">
        {error ? (
          <p className="controller-choice-status controller-choice-error" role="alert">
            <span className="icon" translate="no" aria-hidden="true">error</span>{error}
          </p>
        ) : <p className="controller-choice-status" role="status">{status}</p>}
        {action}
      </footer>
      {/* The chips are part of a button, so a new vote is read out from here. */}
      <span className="visually-hidden" role="status">
        {votes.map(function votesCB({ label, voters }) { return label + ": " + voterNames(voters, voterId) + "."; }).join(" ")}
      </span>
    </section>
  );
}
