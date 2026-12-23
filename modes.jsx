// Four ways to teach the two abilities on /tv/modes. The page frame, the list and the controls are the real ones.
import { Link } from "react-router-dom";
import { HomeModeArt } from "../src/views/homeModeArt.jsx";
import { PushMark } from "../src/views/pushMark.jsx";
import "../src/views/modePickerView.css";
import "../src/views/homeView.css";
import "./modes.css";
import { Scene, Icon } from "./main.jsx";
import { scenes, EVENT_AT } from "./scenes.js";
import { looks } from "./effects.js";
import { previews } from "../src/views/homeScenes.js";
import { ModePreviewBoard } from "../src/views/modePreviewBoard.jsx";

const modes = [
  ["double-snake", "Double Snake"], ["orchard-sprint", "Orchard Sprint"], ["wraparound", "Wraparound"], ["checkpoint-chase", "Checkpoint Chase"],
  ["hot-apple", "Hot Apple"], ["closing-walls", "Closing Walls"], ["switcheroo", "Switcheroo"],
];
const rules = { "orchard-sprint": "Race for the apples. A crash sends your snake back to the start.", "checkpoint-chase": "Race through your checkpoints in order. A crash costs the round." };
const how = {
  dash: "Both steer right. Tap Dash to move an extra tile.",
  hook: "Aim together at the apple four tiles ahead. Tap Hook to pull it in.",
  reach: "Drive straight past the flag. Tap Reach to collect it.",
};
const comic = {
  dash: ["Steer the same way", "One of you taps Dash", "Move one extra tile"],
  hook: ["Both aim at the apple", "One of you taps Hook", "The apple slides in"],
  reach: ["Drive past the flag", "One of you taps Reach", "You get the flag"],
};
const LOOK = "c", icon = id => looks[id][LOOK].icon;
const PRESS = 620; // the press shows just before the snake answers
let on = "apples", state = "playing"; // the kind of mode the page is showing, and playing, paused or reduced (motion)
const board = (id, t, view = { x: 0, y: 0, w: 16, h: 8 }, width = 1280) =>
  <Scene width={width} height={Math.round(width * view.h / view.w)} view={view} rows={8} ability={id} look={LOOK} t={t} on={on} still={width === 1280 && state === "reduced"} />;

function AbilityButton({ id, active, pressed, big }) {
  return (
    <button type="button" className={"button ability-button" + (active ? "" : " button-secondary") + (pressed ? " ability-pressed" : "") + (big ? " ability-big" : "")} aria-pressed={active}>
      <Icon>{icon(id)}</Icon>{scenes[id].label}{pressed && <span className="tap-ring" />}
    </button>
  );
}
function Quiet({ name, children }) { return <button type="button" className="button button-secondary quiet"><Icon>{name}</Icon>{children}</button>; }

// A: the buttons sit on the board, as the issue describes today
function OnTheBoard({ pair, id, t, pressed }) {
  return (
    <div className="teach teach-a">
      <div className="mode-picker-board"><div className="teach-stage">{board(id, t)}</div></div>
      <div className="on-board">
        <div className="row">{pair.map(p => <AbilityButton key={p} id={p} active={p === id} pressed={p === id && pressed} />)}</div>
        <div className="on-board-right"><Quiet name="pause">Pause</Quiet><Quiet name="grid_on">Overview</Quiet></div>
        <p>{how[id]}</p>
      </div>
    </div>
  );
}

// B: what each player does with their own phone, next to what the snake does
function Phone({ name, pair, id, pressed, aim }) {
  return (
    <figure className="mini-phone">
      <figcaption><span className="mini-initial">{name[0]}</span>{name}</figcaption>
      <div className="mini-screen">
        <div className="mini-head"><span className="mini-stick"><i /></span><span className="mini-eye" /><span className="mini-eye" />{aim && <Icon className="mini-aim">keyboard_double_arrow_right</Icon>}</div>
        <div className="mini-cards">{pair.map(p => (
          <span key={p} className={"mini-card" + (p === id && pressed ? " mini-card-pressed" : "")}><b><Icon>{icon(p)}</Icon></b>{scenes[p].label}{p === id && pressed && <Icon className="mini-finger">touch_app</Icon>}</span>
        ))}</div>
      </div>
    </figure>
  );
}
function TwoPhones({ pair, id, t, pressed }) {
  return (
    <div className="teach teach-b">
      <div className="row teach-tabs"><Quiet name="grid_on">Overview</Quiet>{pair.map(p => <AbilityButton key={p} id={p} active={p === id} />)}<span className="push"><Quiet name="pause">Pause</Quiet></span></div>
      <div className="teach-split">
        <div className="mode-picker-board"><div className="teach-stage">{board(id, t, { x: { dash: 1.5, hook: .9, reach: 2.9 }[id], y: 2, w: 12, h: 6 })}</div></div>
      </div>
      <p className="teach-line">{how[id]}</p>
      <div className="phones"><Phone name="Ada" pair={pair} id={id} pressed={pressed} /><Phone name="Max" pair={pair} id={id} /></div>
    </div>
  );
}

// C: three numbered pictures that all stay on screen
function Comic({ pair, id, t }) {
  const view = { dash: { x: 2.8, y: 1, w: 7.6, h: 6.95 }, hook: { x: 3.9, y: 1.4, w: 7, h: 6.4 }, reach: { x: 4.4, y: 1.4, w: 7, h: 6.4 } }[id];
  const now = t < PRESS ? 0 : t < EVENT_AT ? 1 : 2;
  const pictures = [
    board(id, Math.min(t, EVENT_AT - 1), view, 820),
    <div className="comic-phone"><span className="comic-card"><b><Icon>{icon(id)}</Icon></b><strong>{scenes[id].label}</strong><Icon className="comic-finger">touch_app</Icon></span></div>,
    board(id, Math.max(t, EVENT_AT + { dash: 285, hook: 215, reach: 210 }[id]), view, 820),
  ];
  return (
    <div className="teach teach-c">
      <div className="row teach-tabs"><Quiet name="grid_on">Overview</Quiet>{pair.map(p => <AbilityButton key={p} id={p} active={p === id} />)}<span className="push"><Quiet name="pause">Pause</Quiet></span></div>
      <ol className="comic">{comic[id].map((text, i) => (
        <li key={text} data-now={i === now}><div className="comic-picture">{pictures[i]}</div><p><span>{i + 1}</span>{text}</p></li>
      ))}</ol>
    </div>
  );
}

// D: one big board and a playlist of three short clips
function Playlist({ pair, id, t, modeId }) {
  const done = Math.min(1, t / 2000), overview = id === "mode", still = state === "reduced", paused = state === "paused";
  const clips = [["mode", "Overview", "How a round works"], ...pair.map(p => [p, scenes[p].label, scenes[p].text])];
  const next = scenes[pair[0]].label, line = overview ? "A normal round. " + (still ? "Pick " + next + " to see how it works." : next + " is next.") : how[id];
  return (
    <div className="teach teach-d">
      <div className="mode-picker-board"><div className="teach-stage">{overview ? <ModePreviewBoard mode={previews.find(p => p.id === modeId)} label="" /> : board(id, t)}</div></div>
      <div className="playlist">{clips.map(([key, name, text]) => {
        const view = { dash: { x: 1.6, y: 2 }, hook: { x: 4.7, y: 2 }, reach: { x: 5, y: 2.6 } }[key];
        return (
          <button type="button" key={key} className="clip" aria-pressed={key === id}>
            <span className="clip-picture">{view ? board(key, EVENT_AT + (key === "dash" ? 160 : 230), { ...view, w: 5.6, h: 5 }, 336) : <HomeModeArt mode={modeId} />}</span>
            <span className="clip-text"><strong>{key !== "mode" && <Icon>{icon(key)}</Icon>}{name}</strong><span>{text}</span></span>
            {key === id && !still && <span className="clip-bar"><i style={{ width: done * 100 + "%" }} /></span>}
          </button>
        );
      })}</div>
      <p className="teach-line">{line}</p>
      {!still && <div className="teach-pause"><Quiet name={paused ? "play_arrow" : "pause"}>{paused ? "Play" : "Pause"}</Quiet></div>}
    </div>
  );
}

const layouts = { a: OnTheBoard, b: TwoPhones, c: Comic, d: Playlist };

export function Modes({ t, layout, ability, auto, checkpoints, state: now = "playing" }) {
  state = now;
  const clip = 2100; // moving picture: Dash, then Hook, at the preview's own pace (one tile every 350 ms)
  const id = auto ? (t < clip ? "dash" : checkpoints ? "reach" : "hook") : ability;
  const time = auto ? Math.min(2000, (t % clip) * 400 / 350) : t;
  const flags = checkpoints || id === "reach"; on = flags ? "flags" : "apples";
  const modeId = flags ? "checkpoint-chase" : "orchard-sprint";
  const pair = ["dash", flags ? "reach" : "hook"], at = modes.findIndex(m => m[0] === modeId), Layout = layouts[layout];
  return (
    <main className="mode-picker" data-shot>
      <header className="mode-picker-rail"><Link className="mode-picker-brand" to="/"><PushMark /> PUSH/PULL</Link><Link className="button button-secondary" to="/tv">Back to lobby</Link></header>
      <div className="mode-picker-panel">
        <nav className="mode-picker-list"><h1 className="mode-picker-title">Game modes</h1><ul>{modes.map(([key, name]) => (
          <li key={key}><button className="mode-picker-mode" type="button" aria-pressed={key === modeId}><HomeModeArt mode={key} /><span className="mode-picker-mode-name">{name}</span>{key === modeId && <span className="mode-picker-arrow">›</span>}</button></li>
        ))}</ul></nav>
        <section className={"mode-picker-detail detail-" + layout}>
          <p className="mode-picker-count numbers">Mode {at + 1} of {modes.length}</p>
          <div className="mode-picker-caption"><h2 className="mode-picker-name">{modes[at][1]}</h2><p className="mode-picker-rule">{rules[modeId]}</p></div>
          <Layout pair={pair} id={id} t={time} modeId={modeId} pressed={time >= PRESS && time < EVENT_AT + 200} />
          <div className="mode-picker-controls"><button className="button button-secondary" type="button">← Previous</button><span className="mode-picker-progress">{modes.map(([key]) => <span key={key} data-current={key === modeId} />)}</span><button className="button" type="button">Next →</button></div>
        </section>
      </div>
    </main>
  );
}
