// Presenter: passes the practice board and lesson state to the TV view.
import { observer } from "mobx-react-lite";
import { COLUMNS, ROWS, TICK_MS } from "../model/doubleSnakeRules.js";
import { PracticeView } from "../views/practiceView.jsx";

export const PracticePresenter = observer(function PracticePresenter({ model, room, direct }) {
  return (
    <PracticeView
      columns={COLUMNS}
      rows={ROWS}
      tickMs={TICK_MS}
      teams={model.readyTeams}
      team={model.team}
      lesson={model.lesson}
      step={model.lessonIndex + 1}
      complete={model.complete}
      attempt={model.attempt}
      snakes={model.snakes}
      apples={model.apples}
      inputs={model.inputs}
      steering={model.steering}
      releaseSticks={model.releaseSticks}
      retry={model.retry}
      reconnecting={room.reconnectingHost || room.hostRecovery === "clearing"}
      error={room.error}
      active={room.practiceActive}
      pending={room.practicePending}
      direct={direct}
      onOpen={model.open}
      onStart={model.start}
      onExit={model.exit}
    />
  );
});
