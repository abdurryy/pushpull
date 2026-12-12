// Model regression (#229): the TV lobby finds the host's local weather, and a city the host types always wins.
// fetch is replaced by a stub, so no test talks to the real location or weather services.
import assert from "node:assert/strict";
import test from "node:test";
import { model } from "../src/model/PushPullModel.js";
import { findLocalCity } from "../src/api/locationSource.js";

const GEOJS = { city: "Uppsala", country: "Sweden", latitude: "59.8586", longitude: "17.6389" };
const PARIS = { results: [{ name: "Paris", country: "France", latitude: 48.85, longitude: 2.35 }] };
const FORECAST = { current: { wind_speed_10m: 4, wind_direction_10m: 90, precipitation: 0, is_day: 1 } };

// A fresh copy of the model, getters included, with its own promise states.
function freshModel() {
  const copy = Object.defineProperties({}, Object.getOwnPropertyDescriptors(model));
  copy.cityQuery = "";
  copy.weatherPromiseState = {};
  copy.localWeatherPromiseState = {};
  return copy;
}

function jsonResponse(data) {
  return { ok: true, status: 200, json: async function jsonACB() { return data; } };
}

// Answers each service with the given data. The location answer can be held back to arrive late.
function stubFetch({ location = GEOJS, locationGate = null, failLocation = false } = {}) {
  const calls = [];
  globalThis.fetch = async function fetchStubACB(url) {
    calls.push(String(url));
    if (String(url).includes("geojs")) {
      if (locationGate) await locationGate;
      if (failLocation) throw new TypeError("Failed to fetch");
      return jsonResponse(location);
    }
    if (String(url).includes("geocoding")) return jsonResponse(PARIS);
    return jsonResponse(FORECAST);
  };
  return calls;
}

function settle() {
  return new Promise(function waitACB(resolve) { setTimeout(resolve, 0); });
}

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
  lobby.findWeather();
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
  lobby.findWeather();
  await settle();
  lobby.setCityQuery("");
  assert.equal(lobby.chosenWeatherState.data.city.name, "Uppsala");
});

test("a location without coordinates is an error, not a place at 0, 0", async function () {
  stubFetch({ location: { country: "Sweden", latitude: "", longitude: null } });
  await assert.rejects(findLocalCity(), /couldn't place/);
});
