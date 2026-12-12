// API module: finds roughly where this device is from its IP address, through GeoJS (free, no key, allows browser requests).
// The request itself is all GeoJS gets: no name, account or room is sent. Plain functions that return promises, like weatherSource.js.
const LOCATION_URL = "https://get.geojs.io/v1/ip/geo.json";

function checkResponseACB(response) {
  if (!response.ok) throw new Error("the location service answered " + response.status);
  return response.json();
}

// GeoJS sends coordinates as strings. An empty or missing value is not a place, so it becomes NaN instead of 0.
function coordinate(value) {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim() !== "") return Number(value);
  return NaN;
}

// Resolves to the nearest city in the same shape as findCity: { name, country, latitude, longitude }.
// Rejects when the service can't place this IP address, so an unknown place is an error the lobby can explain.
export function findLocalCity() {
  function localCityACB(data) {
    const latitude = coordinate(data.latitude);
    const longitude = coordinate(data.longitude);
    const name = data.city || data.region || data.country;
    if (!name || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      throw new Error("the location service couldn't place this device");
    }
    return { name, country: data.country || "", latitude, longitude };
  }

  return fetch(LOCATION_URL).then(checkResponseACB).then(localCityACB);
}
