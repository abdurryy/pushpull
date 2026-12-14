// Model: tracks local input feedback and optionally forwards input to a room.
import { makeAutoObservable } from "mobx";

export function makeControllerModel(room) {
  return makeAutoObservable({
    stick: "idle",
    heldActions: {},

    setStick(direction) {
      this.stick = direction;
      room?.setStick(direction);
    },

    setActionHeld(action, held) {
      const accepted = held && !this.heldActions[action] && (!room || room.pressButton(action));
      this.heldActions[action] = held;
      return Boolean(accepted);
    },

    clearActions() {
      this.heldActions = {};
    },

    clearInput() {
      this.setStick("idle");
      this.clearActions();
    },
  }, {}, { autoBind: true });
}

export const controllerModel = makeControllerModel();
