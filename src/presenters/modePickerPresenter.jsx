// Presenter for the TV mode picker (#136): reads the mode catalogue and the host's pick, and turns a pick into one model method.
import { observer } from "mobx-react-lite";
import { modeCatalogue } from "../model/roundModes.js";
import { ModePickerView } from "../views/modePickerView.jsx";

export const ModePickerPresenter = observer(function ModePickerPresenter(props) {
  function pickModeACB(modeId) {
    props.model.pickMode(modeId);
  }

  const ballot = props.room?.role === "host" ? props.room.voteDisplay : null;
  return <ModePickerView modes={modeCatalogue()} pickedId={props.model.pickedModeId} onPickMode={pickModeACB} ballot={ballot} />;
});
