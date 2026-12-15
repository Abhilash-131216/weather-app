const cityInput = document.querySelector("#city-input");
const searchButton = document.querySelector("#search-button");
const result = document.querySelector("#result");

const WEATHER_CODES = {
  0: "☀️ Clear sky",
  1: "🌤️ Mostly clear",
  2: "⛅ Partly cloudy",
  3: "☁️ Overcast",
  45: "🌫️ Fog",
  48: "🌫️ Fog",
  51: "🌦️ Light drizzle",
  53: "🌦️ Drizzle",
  55: "🌧️ Heavy drizzle",
  61: "🌧️ Light rain",
  63: "🌧️ Rain",
  65: "🌧️ Heavy rain",
  80: "🌦️ Rain showers",
  81: "🌧️ Rain showers",
  82: "⛈️ Violent showers",
  95: "⛈️ Thunderstorm",
};

function showMessage(text, isError = false) {
  const p = document.createElement("p");
  p.textContent = text;
  if (isError) p.className = "error";
  result.replaceChildren(p);
}

function createForecast(daily) {
  const list = document.createElement("ul");
  list.className = "forecast";

  daily.time.forEach((date, index) => {
    const item = document.createElement("li");
    const day = new Date(date).toLocaleDateString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
    const max = daily.temperature_2m_max[index];
    const min = daily.temperature_2m_min[index];
    const code = daily.weather_code[index];
    const description = WEATHER_CODES[code] ?? "Unknown";
    item.textContent = `${day}: ${description}, ${min}°C - ${max}°C`;
    list.appendChild(item);
  });

  return list;
}

async function getWeather() {
  const city = cityInput.value.trim();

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

    if (!placeResponse.ok) {
      throw new Error("Could not search for that city.");
    }

    const placeData = await placeResponse.json();
    const place = placeData.results?.[0];

    if (!place) {
      showMessage("City not found. Try another name.", true);
      return;
    }

    const weatherResponse = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,apparent_temperature,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`
    );

    if (!weatherResponse.ok) {
      throw new Error("Could not get weather data.");
    }

    const weatherData = await weatherResponse.json();
    const current = weatherData.current;

    const heading = document.createElement("h2");
    heading.textContent = `${place.name}, ${place.country}`;

    const temperature = document.createElement("p");
    temperature.textContent = `Temperature: ${current.temperature_2m}°C`;

    const apparentTemperature = document.createElement("p");
    apparentTemperature.textContent = `Feels like: ${current.apparent_temperature}°C`;

    const wind = document.createElement("p");
    wind.textContent = `Wind: ${current.wind_speed_10m} km/h`;

    const forecastHeading = document.createElement("h3");
    forecastHeading.textContent = "7-day forecast";

    result.replaceChildren(
      heading,
      temperature,
      apparentTemperature,
      wind,
      forecastHeading,
      createForecast(weatherData.daily)
    );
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

searchButton.addEventListener("click", getWeather);

cityInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    getWeather();
  }
});