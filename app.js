const searchForm = document.querySelector("#search-form");
const cityInput = document.querySelector("#city-input");
const searchButton = document.querySelector("#search-button");
const result = document.querySelector("#result");
const mapBox = document.querySelector("#map");

// ---------- Map ----------
let map = null;
let marker = null;

if (typeof L !== "undefined") {
  map = L.map("map").setView([20.59, 78.96], 5);

  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18,
    attribution: "&copy; OpenStreetMap contributors",
  }).addTo(map);

  addRadar();
} else {
  mapBox.textContent =
    "Map could not load. Check your internet connection or the Leaflet script in index.html.";
  mapBox.style.padding = "16px";
}

function showOnMap(place) {
  if (!map) return;
  const position = [place.latitude, place.longitude];

  map.invalidateSize();
  map.setView(position, 9);

  if (marker) {
    marker.setLatLng(position);
  } else {
    marker = L.marker(position).addTo(map);
  }
  marker.bindPopup(place.name).openPopup();
}

async function addRadar() {
  try {
    const response = await fetch("https://api.rainviewer.com/public/weather-maps.json");
    if (!response.ok) return;
    const data = await response.json();
    const frame = data.radar.past.at(-1);

    L.tileLayer(`${data.host}${frame.path}/256/{z}/{x}/{y}/2/1_1.png`, {
      opacity: 0.6,
      attribution: "Radar: RainViewer",
    }).addTo(map);
  } catch {
    // radar is optional, so ignore failures
  }
}

// ---------- Weather ----------
const WEATHER_CODES = {
  0: ["☀️", "Clear sky"],
  1: ["🌤️", "Mostly clear"],
  2: ["⛅", "Partly cloudy"],
  3: ["☁️", "Overcast"],
  45: ["🌫️", "Fog"],
  48: ["🌫️", "Fog"],
  51: ["🌦️", "Light drizzle"],
  53: ["🌦️", "Drizzle"],
  55: ["🌧️", "Heavy drizzle"],
  61: ["🌧️", "Light rain"],
  63: ["🌧️", "Rain"],
  65: ["🌧️", "Heavy rain"],
  80: ["🌦️", "Rain showers"],
  81: ["🌧️", "Rain showers"],
  82: ["⛈️", "Violent showers"],
  95: ["⛈️", "Thunderstorm"],
};

function weatherInfo(code) {
  return WEATHER_CODES[code] ?? ["🌡️", "Unknown"];
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function showMessage(text, isError = false) {
  result.replaceChildren(el("p", isError ? "error" : "", text));
}

function stat(label, value) {
  const box = el("div", "stat");
  box.append(el("div", "label", label), el("div", "value", value));
  return box;
}

function createCurrent(place, current) {
  const [icon, text] = weatherInfo(current.weather_code);
  const card = el("div", "card");

  card.append(el("h2", "", "Current weather"));
  card.append(
    el(
      "p",
      "muted",
      new Date(current.time).toLocaleTimeString("en-IN", {
        hour: "numeric",
        minute: "2-digit",
      })
    )
  );

  const now = el("div", "now");
  const info = el("div");
  info.append(
    el("p", "cond", text),
    el("p", "muted", `Feels like ${Math.round(current.apparent_temperature)}°`)
  );
  now.append(
    el("span", "icon", icon),
    el("span", "temp", `${Math.round(current.temperature_2m)}°C`),
    info
  );

  const stats = el("div", "stats");
  stats.append(
    stat("Wind", `${current.wind_speed_10m} km/h`),
    stat("Humidity", `${current.relative_humidity_2m}%`),
    stat("Visibility", `${Math.round(current.visibility / 1000)} km`),
    stat("Pressure", `${Math.round(current.pressure_msl)} mb`),
    stat("Dew point", `${Math.round(current.dew_point_2m)}°`)
  );

  card.append(now, stats);
  return card;
}

function createHourly(hourly, currentTime) {
  const wrapper = el("div");
  wrapper.append(el("h2", "section-title", "Hourly"));

  const row = el("div", "scroll-row");
  const start = hourly.time.findIndex(
    (t) => t.slice(0, 13) === currentTime.slice(0, 13)
  );

  for (let i = start; i < start + 24 && i < hourly.time.length; i++) {
    const [icon] = weatherInfo(hourly.weather_code[i]);
    const card = el("div", "mini");
    const hour = new Date(hourly.time[i]).toLocaleTimeString("en-IN", {
      hour: "numeric",
      hour12: true,
    });
    card.append(
      el("div", "when", hour),
      el("div", "icon", icon),
      el("div", "hi", `${Math.round(hourly.temperature_2m[i])}°`)
    );
    row.append(card);
  }

  wrapper.append(row);
  return wrapper;
}

function createDaily(daily) {
  const wrapper = el("div");
  wrapper.append(el("h2", "section-title", "7-day forecast"));

  const row = el("div", "scroll-row");
  daily.time.forEach((date, i) => {
    const d = new Date(date);
    const [icon] = weatherInfo(daily.weather_code[i]);
    const card = el("div", "mini");
    card.append(
      el("div", "when", d.toLocaleDateString("en-IN", { weekday: "short" })),
      el("div", "date", d.toLocaleDateString("en-IN", { day: "numeric", month: "short" })),
      el("div", "icon", icon),
      el("div", "hi", `${Math.round(daily.temperature_2m_max[i])}°`),
      el("div", "lo", `${Math.round(daily.temperature_2m_min[i])}°`)
    );
    row.append(card);
  });

  wrapper.append(row);
  return wrapper;
}

async function getWeather(city) {
  if (!city) {
    showMessage("Please enter a city name.", true);
    return;
  }

  showMessage("Loading...");
  searchButton.disabled = true;

  try {
    const placeResponse = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`
    );
    if (!placeResponse.ok) throw new Error("Could not search for that city.");

    const placeData = await placeResponse.json();
    const place = placeData.results?.[0];
    if (!place) {
      showMessage("City not found. Try another name.", true);
      return;
    }

    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
      `&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,pressure_msl,dew_point_2m,visibility,weather_code` +
      `&hourly=temperature_2m,weather_code` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min` +
      `&timezone=auto`;

    const weatherResponse = await fetch(url);
    if (!weatherResponse.ok) throw new Error("Could not get weather data.");
    const data = await weatherResponse.json();

    const placeName = el("h1", "place", `${place.name}, ${place.admin1 ?? place.country}`);

    result.replaceChildren(
      placeName,
      createCurrent(place, data.current),
      createHourly(data.hourly, data.current.time),
      createDaily(data.daily)
    );

    showOnMap(place);
  } catch (error) {
    if (error instanceof TypeError) {
      showMessage("Network problem. Check your internet connection.", true);
    } else {
      showMessage(`Error: ${error.message}`, true);
    }
  } finally {
    searchButton.disabled = false;
  }
}

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  getWeather(cityInput.value.trim());
});

getWeather("Mysuru");