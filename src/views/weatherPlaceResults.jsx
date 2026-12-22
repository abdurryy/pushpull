// View: show manual weather search results and let the host pick a matching place.
import { useId } from "react";
import { StatusMessage } from "./statusMessage.jsx";
import "./weatherPlaceResults.css";

export function formatWeatherPlace(place) {
  return [...new Set([place.name, place.region, place.country].filter(Boolean))].join(", ");
}

export function WeatherPlaceResults({ searchStatus, places, requiresSelection, selectedId, forecastStatus, onSearch, onChoosePlace, children }) {
  const selectId = useId();
  const placeLabels = places.map(formatWeatherPlace);
  // The dropdown only appears when the host has to pick one of the matching places.
  const needsChoice = places.length > 1 || (requiresSelection && places.length === 1);

  function choosePlaceACB(event) {
    onChoosePlace(Number(event.currentTarget.value));
  }

  function retryForecastACB() {
    onChoosePlace(selectedId);
  }

  function renderOptionCB(place, index) {
    const label = placeLabels[index];
    const detail = placeLabels.indexOf(label) !== placeLabels.lastIndexOf(label)
      ? " (" + place.latitude + ", " + place.longitude + ")" : "";
    return <option key={place.id} value={place.id}>{label + detail}</option>;
  }

  function renderStatus() {
    if (searchStatus === "loading") {
      return <StatusMessage kind="searching">Looking for cities… You can start in clear conditions.</StatusMessage>;
    }
    if (searchStatus === "error") {
      return <StatusMessage kind="error" onRetry={onSearch}>Couldn't search for cities. You can start in clear conditions.</StatusMessage>;
    }
    if (forecastStatus === "loading") {
      return <StatusMessage kind="searching">Checking the forecast…</StatusMessage>;
    }
    if (forecastStatus === "error") {
      return <StatusMessage kind="error" onRetry={retryForecastACB}>Couldn't get the forecast.</StatusMessage>;
    }
    if (forecastStatus === "done") return children;
    if (searchStatus === "done" && places.length === 0) {
      return <StatusMessage kind="empty">No city found. Try another city or start in clear conditions.</StatusMessage>;
    }
    if (searchStatus === "done" && needsChoice && selectedId === null) {
      // role="status" lets a screen reader announce the hint when the search finishes.
      return <p role="status">Choose a city to see its weather.</p>;
    }
    if (searchStatus === "idle") return <p>Search for a city to use its weather in the next round.</p>;
    return null;
  }

  return (
    <div className="weather-place-results">
      {needsChoice && (
        <div className="weather-place-choice">
          <label htmlFor={selectId}>Matching cities</label>
          <select id={selectId} value={selectedId ?? ""} onChange={choosePlaceACB}>
            <option value="" disabled>Choose a city</option>
            {places.map(renderOptionCB)}
          </select>
        </div>
      )}
      {renderStatus()}
    </div>
  );
}
