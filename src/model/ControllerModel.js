// Model: tracks local input feedback and optionally forwards input to a room.
import { makeAutoObservable } from "mobx";

export function makeControllerModel(room) {
  return makeAutoObservable({
    stick: "idle",
    heldActions: {},
    heldDirections: new Map(),

    setStick(direction) {
      this.stick = direction;
      room?.setStick(direction);
    },

    holdDirection(direction, source) {
      if (this.heldDirections.has(source)) return false;
      this.heldDirections.set(source, direction);
      this.setStick(direction);
      return true;
    },

    releaseDirection(source) {
      if (!this.heldDirections.delete(source)) return;
      // Let the most recently pressed direction win while more than one input is held.
      const direction = [...this.heldDirections.values()].at(-1) ?? "idle";
      if (this.stick !== direction) this.setStick(direction);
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
      this.heldDirections.clear();
      this.setStick("idle");
      this.clearActions();
    },
  }, {}, { autoBind: true });
}

export const controllerModel = makeControllerModel();
