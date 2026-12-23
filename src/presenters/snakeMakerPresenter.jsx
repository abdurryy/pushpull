// Presenter for the snake maker: connects the snake being made to the maker view, for a first snake and for changing one (#679).
import { observer } from "mobx-react-lite";
import { NAME_LENGTH } from "../model/playerName.js";
import { SNAKE_COLORS, SNAKE_PARTS, SNAKE_PATTERNS } from "../model/snakeParts.js";
import { SnakeMakerView } from "../views/snakeMakerView.jsx";
import { LoginPresenter } from "./loginPresenter.jsx";

export const SnakeMakerPresenter = observer(function SnakeMakerPresenter({ model }) {
  const viewProps = {
    parts: SNAKE_PARTS,
    colors: SNAKE_COLORS,
    patterns: SNAKE_PATTERNS,
    // Read every part here, so the presenter renders again when one of them changes.
    snake: { ...model.snakeDraft },
    displayName: model.profile?.displayName,
    nameLength: NAME_LENGTH,
    changing: model.snakeMakerOpen,
    returning: model.isReturningPlayer,
    wins: model.matchStats.wins,
    onPickPart: model.pickSnakePart,
    onPickColor: model.pickSnakeColor,
    onPickPattern: model.pickSnakePattern,
    onShuffle: model.shuffleSnake,
    onSave: model.saveSnake,
    onClose: model.closeSnakeMaker,
  };
  return <LoginPresenter model={model} view={SnakeMakerView} viewProps={viewProps} />;
});
