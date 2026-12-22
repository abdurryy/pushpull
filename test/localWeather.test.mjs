// Model regression (#229): the TV lobby finds the host's local weather, and a city the host types always wins.
// fetch is replaced by a stub, so no test talks to the real location or weather services.
import assert from "node:assert/strict";
import test from "node:test";
import { model } from "../src/model/PushPullModel.js";
import { findLocalCity } from "../src/api/locationSource.js";
import { getWeatherForPlace, searchPlaces } from "../src/api/weatherSource.js";

const GEOJS = { city: "Uppsala", country: "Sweden", latitude: "59.8586", longitude: "17.6389" };
const PARIS = { results: [{ id: 1, name: "Paris", feature_code: "PPLC", country: "France", latitude: 48.85, longitude: 2.35 }] };
const SPRINGFIELDS = { results: [
  { id: 2, name: "Springfield", feature_code: "PPLA", admin1: "Illinois", country: "United States", latitude: 39.80, longitude: -89.65 },
  { id: 3, name: "Springfield", feature_code: "PPLA", admin1: "Massachusetts", country: "United States", latitude: 42.10, longitude: -72.59 },
] };
const FORECAST = { current: { wind_speed_10m: 4, wind_direction_10m: 90, precipitation: 0, is_day: 1 } };

// A fresh copy of the model, getters included, with its own promise states.
function freshModel() {
  const copy = Object.defineProperties({}, Object.getOwnPropertyDescriptors(model));
  copy.cityQuery = "";
  copy.placeSearchState = {};
  copy.selectedWeatherPlaceId = null;
  copy.weatherPromiseState = {};
  copy.localWeatherPromiseState = {};
  return copy;
}

function jsonResponse(data) {
  return { ok: true, status: 200, json: async function jsonACB() { return data; } };
}

// Answers each service with the given data. The location answer can be held back to arrive late.
function stubFetch({ location = GEOJS, locationGate = null, failLocation = false, places = PARIS } = {}) {
  const calls = [];
  globalThis.fetch = async function fetchStubACB(url) {
    calls.push(String(url));
    if (String(url).includes("geojs")) {
      if (locationGate) await locationGate;
      if (failLocation) throw new TypeError("Failed to fetch");
      return jsonResponse(location);
    }
    if (String(url).includes("geocoding")) return jsonResponse(places);
    return jsonResponse(FORECAST);
  };
  return calls;
}

function settle() {
  return new Promise(function waitACB(resolve) { setTimeout(resolve, 0); });
}

test("place search keeps the regions and coordinates of cities with the same name", async function () {
  const calls = stubFetch({ places: SPRINGFIELDS });
  const { places, requiresSelection } = await searchPlaces("Springfield");
  assert.equal(requiresSelection, false);
  assert.deepEqual(places.map(function regionCB(place) { return place.region; }), ["Illinois", "Massachusetts"]);
  assert.equal(places[1].country, "United States");
  assert.equal(new URL(calls[0]).searchParams.get("count"), "100");

  const forecast = await getWeatherForPlace(places[1]);
  const params = new URL(calls[1]).searchParams;
  assert.equal(params.get("latitude"), "42.1");
  assert.equal(params.get("longitude"), "-72.59");
  assert.equal(forecast.city.id, 3);
  assert.equal(forecast.weather.windSpeed, 4);
});

test("place search returns a list for one match or no matches", async function () {
  stubFetch();
  assert.deepEqual(await searchPlaces("Paris"), { places: [{
    id: 1, name: "Paris", region: undefined, country: "France", latitude: 48.85, longitude: 2.35,
  }], requiresSelection: false });
  stubFetch({ places: {} });
  assert.deepEqual(await searchPlaces("Unknown city"), { places: [], requiresSelection: false });
});

test("opening the lobby finds the local weather without anybody typing a city", async function () {
  stubFetch();
  const lobby = freshModel();
  lobby.findLocalWeather();
  assert.equal(lobby.weatherSource, "local");
  await settle();
  assert.equal(lobby.chosenWeatherState.data.city.name, "Uppsala");
  assert.equal(lobby.chosenWeatherState.data.city.latitude, 59.8586);
  assert.equal(lobby.chosenWeatherState.data.weather.windSpeed, 4);
});

test("the lookup runs once, and again only after a failure", async function () {
  const calls = stubFetch({ failLocation: true });
  const lobby = freshModel();
  lobby.findLocalWeather();
  await settle();
  assert.ok(lobby.localWeatherPromiseState.error);
  stubFetch();
  lobby.findLocalWeather();
  await settle();
  assert.equal(lobby.localWeatherPromiseState.data.city.name, "Uppsala");
  const callsAfterSuccess = stubFetch();
  lobby.findLocalWeather();
  await settle();
  assert.equal(calls.length, 1);
  assert.equal(callsAfterSuccess.length, 0);
});

test("a city typed while the lookup is pending wins, even when the local answer arrives late", async function () {
  let release;
  const locationGate = new Promise(function gateACB(resolve) { release = resolve; });
  stubFetch({ locationGate });
  const lobby = freshModel();
  lobby.findLocalWeather();
  lobby.setCityQuery("Paris");
  lobby.findPlaces();
  await settle();
  release();
  await settle();
  assert.equal(lobby.weatherSource, "city");
  assert.equal(lobby.chosenWeatherState.data.city.name, "Paris");
});

test("clearing the typed city brings back the local weather", async function () {
  stubFetch();
  const lobby = freshModel();
  lobby.findLocalWeather();
  lobby.setCityQuery("Paris");
  lobby.findPlaces();
  await settle();
  lobby.setCityQuery("");
  assert.equal(lobby.chosenWeatherState.data.city.name, "Uppsala");
});

test("an older city search cannot present or automatically select a result", async function () {
  stubFetch();
  const normalFetch = globalThis.fetch;
  let release;
  const delayed = new Promise(function holdSearchACB(resolve) { release = resolve; });
  globalThis.fetch = function delayOldSearchACB(url) {
    return new URL(url).searchParams.get("name") === "Springfield" ? delayed : normalFetch(url);
  };
  const lobby = freshModel();
  lobby.setCityQuery("Springfield");
  lobby.findPlaces();
  lobby.setCityQuery("Paris");
  lobby.findPlaces();
  await settle();
  release(jsonResponse({ results: [SPRINGFIELDS.results[0]] }));
  await settle();

  assert.equal(lobby.weatherPlaces[0].name, "Paris");
  assert.equal(lobby.chosenWeatherState.data.city.name, "Paris");
});

test("only the selected place can supply weather, including after clearing the query", async function () {
  const calls = stubFetch({ places: SPRINGFIELDS });
  const normalFetch = globalThis.fetch;
  let release;
  globalThis.fetch = function delayFirstPlaceACB(url) {
    if (new URL(url).searchParams.get("latitude") !== "39.8") return normalFetch(url);
    return new Promise(function holdForecastACB(resolve) { release = resolve; });
  };
  const lobby = freshModel();
  lobby.findLocalWeather();
  lobby.setCityQuery("Springfield");
  lobby.findPlaces();
  await settle();
  assert.equal(lobby.weatherPlaces.length, 2);
  assert.equal(lobby.weatherPromiseState.data, null);
  assert.equal(calls.filter(function forecastCB(url) { return url.includes("/forecast"); }).length, 1);

  lobby.choosePlace(2);
  lobby.choosePlace(3);
  await settle();
  release(jsonResponse(FORECAST));
  await settle();
  assert.equal(lobby.chosenWeatherState.data.city.region, "Massachusetts");
  lobby.choosePlace(2);
  lobby.setCityQuery("");
  release(jsonResponse(FORECAST));
  await settle();

  assert.equal(lobby.selectedWeatherPlaceId, null);
  assert.deepEqual(lobby.weatherPlaces, []);
  assert.equal(lobby.weatherPromiseState.data, null);
  assert.equal(lobby.chosenWeatherState.data.city.name, "Uppsala");
});

test("searching the same text again keeps the chosen city, and new text starts over (#659)", async function () {
  const calls = stubFetch({ places: SPRINGFIELDS });
  const lobby = freshModel();
  lobby.setCityQuery("Springfield");
  lobby.findPlaces();
  await settle();
  lobby.choosePlace(3);
  await settle();

  lobby.setCityQuery("Springfield ");
  lobby.findPlaces();
  await settle();
  assert.equal(lobby.selectedWeatherPlaceId, 3);
  assert.equal(lobby.chosenWeatherState.data.city.region, "Massachusetts");
  assert.equal(calls.filter(function searchCB(url) { return url.includes("geocoding"); }).length, 1);

  lobby.setCityQuery("Paris");
  stubFetch();
  lobby.findPlaces();
  await settle();
  assert.equal(lobby.weatherPlaces[0].name, "Paris");
  assert.equal(lobby.chosenWeatherState.data.city.name, "Paris");
});

test("a location without coordinates is an error, not a place at 0, 0", async function () {
  stubFetch({ location: { country: "Sweden", latitude: "", longitude: null } });
  await assert.rejects(findLocalCity(), /couldn't place/);
});

test("a country-only search offers no cities or manual forecast and clearing restores local weather", async function () {
  const calls = stubFetch({ places: { results: [
    { id: 4, name: "Sweden", feature_code: "PCLI", latitude: 62, longitude: 15 },
    { id: 5, name: "Sweden Region", feature_code: "ADM1" },
    { id: 6, name: "Sweden Airport", feature_code: "AIRP" },
    { id: 7, name: "Old Sweden", feature_code: "PPLQ" },
    { id: 8, name: "Sweden Point" },
  ] } });
  const lobby = freshModel();
  lobby.findLocalWeather();
  await settle();
  lobby.setCityQuery("Sweden");
  lobby.findPlaces();
  await settle();

  assert.deepEqual(lobby.weatherPlaces, []);
  assert.equal(lobby.selectedWeatherPlaceId, null);
  assert.equal(lobby.chosenWeatherState.data, null);
  assert.equal(calls.filter(function forecastCB(url) { return url.includes("/forecast"); }).length, 1);
  lobby.setCityQuery("");
  assert.equal(lobby.chosenWeatherState.data.city.name, "Uppsala");
});

test("a country and a single matching town require an explicit choice", async function () {
  const town = { id: 10, name: "France", feature_code: "PPL", country: "United States", latitude: 42, longitude: -83 };
  const calls = stubFetch({ places: { results: [
    { id: 9, name: "France", feature_code: "PCLI", latitude: 46, longitude: 2 },
    town,
  ] } });
  const lobby = freshModel();
  lobby.setCityQuery("France");
  lobby.findPlaces();
  await settle();

  assert.deepEqual(lobby.weatherPlaces.map(function idCB(place) { return place.id; }), [town.id]);
  assert.equal(lobby.selectedWeatherPlaceId, null);
  assert.equal(calls.length, 1);
  lobby.choosePlace(9);
  assert.equal(calls.length, 1);
  lobby.choosePlace(town.id);
  await settle();

  assert.equal(lobby.selectedWeatherPlaceId, town.id);
  assert.equal(lobby.chosenWeatherState.data.city.country, "United States");
  const coordinates = new URL(calls[1]).searchParams;
  assert.equal(coordinates.get("latitude"), "42");
  assert.equal(coordinates.get("longitude"), "-83");
});

test("the five-result limit applies after removing non-settlements", async function () {
  const cities = Array.from({ length: 6 }, function cityCB(_, index) {
    return { ...PARIS.results[0], id: index + 10 };
  });
  const administrativeAreas = Array.from({ length: 5 }, function regionCB(_, id) {
    return { id, name: "Paris", feature_code: "ADM2" };
  });
  stubFetch({ places: { results: [...administrativeAreas, ...cities] } });
  const { places, requiresSelection } = await searchPlaces("Paris");
  assert.deepEqual(places.map(function idCB(place) { return place.id; }), [10, 11, 12, 13, 14]);
  assert.equal(requiresSelection, false);
});
