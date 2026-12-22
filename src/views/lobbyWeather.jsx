// View component (TV lobby): the weather button in the top row, and the panel it opens with the city search.
// The panel uses the browser's own popover, so Escape, Done and a click outside close it without React state.
import { useId } from "react";
import { StatusMessage } from "./statusMessage.jsx";
import { formatWeatherPlace, WeatherPlaceResults } from "./weatherPlaceResults.jsx";
import "./lobbyWeather.css";

// One short line about the weather, e.g. "Stockholm, Sweden: 4 m/s wind, rain or snow, night".
// "near you" marks the weather found from the host's location, so it reads as a guess the host can change.
// Without the place, e.g. "4 m/s wind, rain or snow, night", for when the list of matching cities already names it.
function describeWeather(result, nearYou, withPlace = true) {
  const weather = result.weather;
  const wet = weather.precipitation > 0 ? "rain or snow" : "dry";
  const light = weather.isDay ? "daytime" : "night";
  const conditions = weather.windSpeed + " m/s wind, " + wet + ", " + light;
  if (!withPlace) return conditions;
  return formatWeatherPlace(result.city) + (nearYou ? " (near you)" : "") + ": " + conditions;
}

// The icon on the button: rain when it's wet, otherwise the sun or the moon.
function weatherIcon(weather) {
  if (weather.precipitation > 0) return "rainy";
  return weather.isDay ? "sunny" : "bedtime";
}

export function LobbyWeather(props) {
  const panelId = useId();
  const titleId = useId();
  const cityId = useId();

  function cityInputACB(event) {
    props.onCityChange(event.target.value);
  }

  function weatherSubmitACB(event) {
    event.preventDefault();
    props.onSearchWeather();
  }

  function retryLocalWeatherACB() {
    props.onRetryLocalWeather();
  }

  // The button names the city and the weather in two words, e.g. "Märsta: dry night". A long city ends in "…".
  function renderButtonText() {
    const loading = props.weatherStatus === "loading" || props.weatherPlaceStatus === "loading";
    if (loading) return <span className="lobby-weather-words">Finding weather…</span>;
    if (props.weatherStatus !== "done") return <span className="lobby-weather-words">Choose city</span>;
    const weather = props.weatherResult.weather;
    return (
      <>
        <span className="lobby-weather-city">{props.weatherResult.city.name}</span>
        <span className="lobby-weather-words">
          {": " + (weather.precipitation > 0 ? "wet" : "dry") + " " + (weather.isDay ? "day" : "night")}
        </span>
      </>
    );
  }

  function renderIcon() {
    if (props.weatherStatus !== "done") return "partly_cloudy_day";
    return weatherIcon(props.weatherResult.weather);
  }

  // Nobody has typed a city: the weather where the host is, found when the lobby opened.
  function renderLocalWeatherStatus() {
    if (props.weatherStatus === "loading") {
      return <StatusMessage kind="searching">Finding the weather where you are… You can start in clear conditions.</StatusMessage>;
    }
    if (props.weatherStatus === "error") {
      return (
        <StatusMessage kind="error" onRetry={retryLocalWeatherACB}>
          No weather near you. Type a city, or start in clear conditions.
        </StatusMessage>
      );
    }
    if (props.weatherStatus === "done") {
      return <p className="lobby-weather-result" role="status">{describeWeather(props.weatherResult, true)}</p>;
    }
    return <p className="lobby-weather-muted">No weather yet. Type a city, or start in clear conditions.</p>;
  }

  function renderWeatherStatus() {
    if (props.weatherSource === "local") return renderLocalWeatherStatus();
    // The city picker beside the forecast already names the chosen place.
    const withPlace = props.weatherPlaces.length <= 1 && !props.weatherPlaceRequiresSelection;
    return (
      <WeatherPlaceResults searchStatus={props.weatherPlaceStatus} places={props.weatherPlaces}
        requiresSelection={props.weatherPlaceRequiresSelection} selectedId={props.selectedWeatherPlaceId}
        forecastStatus={props.weatherStatus} onSearch={props.onSearchWeather} onChoosePlace={props.onChoosePlace}>
        {props.weatherResult && (
          <p className="lobby-weather-result" role="status">{describeWeather(props.weatherResult, false, withPlace)}</p>
        )}
      </WeatherPlaceResults>
    );
  }

  const searching = props.weatherPlaceStatus === "loading";

  // The weather search works in every state, so the host can pick a city while players join.
  return (
    <>
      <button className="button button-secondary lobby-weather-button" type="button" popoverTarget={panelId}>
        <span className="icon" translate="no" aria-hidden="true">{renderIcon()}</span>
        <span className="visually-hidden">Weather: </span>
        {renderButtonText()}
      </button>
      <section id={panelId} className="lobby-weather-panel" popover="auto" aria-labelledby={titleId}>
        <h2 id={titleId} className="lobby-weather-title">Weather</h2>
        <div className="lobby-weather-status">{renderWeatherStatus()}</div>
        <form className="lobby-weather-form" onSubmit={weatherSubmitACB}>
          <label className="lobby-weather-label" htmlFor={cityId}>City</label>
          <div className="lobby-weather-field">
            <input id={cityId} className="lobby-weather-input" value={props.city} onChange={cityInputACB}
              placeholder="Stockholm" autoComplete="address-level2" enterKeyHint="search" />
            <button className="button button-secondary" type="submit"
              disabled={props.city.trim() === "" || searching} aria-busy={searching}>
              Check weather
            </button>
          </div>
        </form>
        <button className="button lobby-weather-done" type="button" popoverTarget={panelId} popoverTargetAction="hide">
          Done
        </button>
      </section>
    </>
  );
}
