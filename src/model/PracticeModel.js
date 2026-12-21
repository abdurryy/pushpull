// Model: runs the host's short steering lessons using the live sticks and Double Snake rules.
import { makeAutoObservable, reaction } from "mobx";
import { combineSticks, createRound, stepRound, TICK_MS } from "./doubleSnakeRules.js";
import { sameCell } from "./luckyBoxRules.js";

const TEAMS = ["a", "b"];
const LESSONS = ["together", "opposite", "solo"];

export function makePracticeModel(room) {
  const model = makeAutoObservable({
    team: null,
    seats: "",
    lessonIndex: 0,
    round: null,
    releaseSticks: false,
    retry: null,
    attempt: 0,
    cancelledTicks: 0,

    get readyTeams() {
      if (room.role !== "host" || !room.room || room.loading || room.reconnectingHost
        || room.hostRecovery === "clearing" || room.roundStarting || !room.practiceAllowed) return [];
      return TEAMS.filter(function hasPairCB(team) { return room.teams[team].length === 2; });
    },

    get lesson() { return LESSONS[this.lessonIndex]; },
    get complete() { return this.lessonIndex === LESSONS.length; },

    get sticks() {
      if (!this.team || !room.room) return [null, null];
      return this.team === "a" ? room.steering.slice(0, 2) : room.steering.slice(2, 4);
    },

    get inputs() {
      return this.team && !this.releaseSticks && !this.complete ? { [this.team]: this.sticks } : {};
    },

    get steering() {
      const [first, second] = this.inputs[this.team] || [];
      if (!first && !second) return "idle";
      if (!first || !second) return "solo";
      if (first === second) return "together";
      return "opposite";
    },

    get snakes() {
      if (!this.round) return [];
      const [first, second] = this.inputs[this.team] || [];
      const { team, round, steering } = this;
      return TEAMS.map(function practiceSnakeCB(side) {
        const snake = round[side];
        return {
          ...snake,
          team: side,
          looking: side === team ? combineSticks(first, second, snake.heading) || snake.heading : snake.heading,
          torn: side === team && steering === "opposite",
        };
      });
    },

    get apples() {
      return this.round && !this.complete ? [this.round.apple] : [];
    },

    open() { return room.setPracticeActive(true); },

    start(team) {
      if (!room.practiceActive || this.team || !this.readyTeams.includes(team)) return;
      this.team = team;
      this.seats = seatPair(team);
      this.releaseSticks = this.sticks.some(Boolean);
      this.resetBoard();
    },

    resetBoard() {
      const round = createRound();
      const head = round[this.team].body[0];
      // Put the apple three cells straight ahead. Practice has no timer or Lucky Box.
      const offset = this.team === "a" ? 3 : -3;
      this.round = { ...round, apple: { x: head.x + offset, y: head.y }, box: null, boxCooldown: Infinity };
      this.attempt += 1;
    },

    advance() {
      this.lessonIndex += 1;
      this.retry = null;
      this.cancelledTicks = 0;
      if (this.complete) return;
      this.releaseSticks = true;
      this.resetBoard();
    },

    tick() {
      if (!this.team || this.complete) return;
      if (!this.readyTeams.includes(this.team) || this.seats !== seatPair(this.team)) {
        this.exit();
        return;
      }
      if (this.releaseSticks) {
        if (!this.sticks.some(Boolean)) {
          this.releaseSticks = false;
          this.retry = null;
        }
        return;
      }
      const steering = this.steering;
      if (this.lesson !== "together" && steering === this.lesson) {
        // Leave the stopped board in view for a full tick before moving on.
        this.cancelledTicks += 1;
        if (this.cancelledTicks === 2) this.advance();
        return;
      }
      this.cancelledTicks = 0;
      if (steering === "idle") return;

      const inputs = this.team === "a" ? [...this.sticks, null, null] : [null, null, ...this.sticks];
      const next = stepRound(this.round, inputs);
      if (next.outcome) {
        this.retry = "crash";
        this.releaseSticks = true;
        this.resetBoard();
        return;
      }
      const reachedApple = sameCell(next[this.team].body[0], this.round.apple);
      if (reachedApple && steering === this.lesson) {
        this.round = next;
        this.advance();
      } else if (reachedApple) {
        this.retry = this.lesson === "opposite" ? null : "tryAgain";
        this.releaseSticks = true;
        this.resetBoard();
      } else {
        this.round = next;
      }
    },

    exit() { return room.setPracticeActive(false); },

    reset() {
      this.team = null;
      this.seats = "";
      this.lessonIndex = 0;
      this.round = null;
      this.releaseSticks = false;
      this.retry = null;
      this.cancelledTicks = 0;
    },
  }, {}, { autoBind: true });

  function seatPair(team) {
    return room.teams[team].map(function seatIdCB(player) { return player.id; }).join(",");
  }

  let clock;
  const stopSession = reaction(
    function activeSessionACB() { return room.practiceActive; },
    function resetSessionACB(active) { if (!active) model.reset(); },
  );
  const stopClock = reaction(
    function readPlayingACB() { return Boolean(model.team) && !model.complete; },
    function syncClockACB(playing) {
      clearInterval(clock);
      if (playing) clock = setInterval(model.tick, TICK_MS);
    },
  );

  return {
    model,
    dispose() {
      stopSession();
      stopClock();
      clearInterval(clock);
    },
  };
}
