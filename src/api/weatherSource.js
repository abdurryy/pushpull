// API module: talks to Open-Meteo (free, no key, allows browser requests). Plain functions that return promises, like the lab's dishSource.
import { findLocalCity } from "./locationSource.js";

const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const MAX_PLACES = 5;

function checkResponseACB(response) {
  if (!response.ok) throw new Error("the weather service answered " + response.status);
  return response.json();
}

export function searchPlaces(name) {
  const params = new URLSearchParams({ name, count: MAX_PLACES, language: "en", format: "json" });

  function readPlacesACB(data) {
    return (data.results ?? []).slice(0, MAX_PLACES).map(function placeCB(place) {
      return {
        id: place.id, name: place.name, region: place.admin1, country: place.country,
        latitude: place.latitude, longitude: place.longitude,
      };
    });
  }

  return fetch(GEOCODING_URL + "?" + params).then(checkResponseACB).then(readPlacesACB);
}

// Uses the forecast endpoint's current conditions: wind, precipitation and day/night.
// Wind speed is in m/s, direction in degrees (where it blows from).
export function getCurrentWeather(latitude, longitude) {
  const params = new URLSearchParams({
    latitude,
    longitude,
    current: "wind_speed_10m,wind_direction_10m,precipitation,is_day",
    wind_speed_unit: "ms",
  });

  function currentWeatherACB(data) {
    return {
      windSpeed: data.current.wind_speed_10m,
      windDirection: data.current.wind_direction_10m,
      precipitation: data.current.precipitation,
      isDay: data.current.is_day === 1,
    };
  }

  return fetch(FORECAST_URL + "?" + params).then(checkResponseACB).then(currentWeatherACB);
}

export function getWeatherForPlace(city) {
  function cityAndWeatherACB(weather) {
    return { city, weather };
  }
  return getCurrentWeather(city.latitude, city.longitude).then(cityAndWeatherACB);
}

// The weather where this device is, found from its IP address (#229).
export function getLocalWeather() {
  return findLocalCity().then(getWeatherForPlace);
}
