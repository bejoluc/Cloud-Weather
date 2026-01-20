const state = {
    favorites: JSON.parse(localStorage.getItem('weather_favorites')) || [],
    history: JSON.parse(localStorage.getItem('weather_history')) || [],
    currentCity: null,
    weatherData: null
};

// DOM Elements
const cityInput = document.getElementById('city-input');
const searchBtn = document.getElementById('search-btn');
const locationBtn = document.getElementById('location-btn');
const weatherDisplay = document.getElementById('weather-display');
const errorMsg = document.getElementById('error-message');
const favoritesList = document.getElementById('favorites-list');
const historyList = document.getElementById('history-list');
const favoriteBtn = document.getElementById('favorite-btn');

// --- Initialization ---
function init() {
    renderFavorites();
    renderHistory();

    searchBtn.addEventListener('click', () => handleSearch(cityInput.value));
    cityInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSearch(cityInput.value);
    });

    favoriteBtn.addEventListener('click', toggleFavorite);

    locationBtn.addEventListener('click', () => {
        if (!navigator.geolocation) {
            showError("Geolocation is not supported by your browser");
            return;
        }
        navigator.geolocation.getCurrentPosition(
            (pos) => handleSearch(null, pos.coords.latitude, pos.coords.longitude),
            () => showError("Unable to retrieve your location")
        );
    });
}

// --- Core Logic ---
async function handleSearch(city, lat = null, lon = null) {
    if (!city && !lat) return;

    showError(null); // Clear errors

    try {
        let url = `${window.BACKEND_URL}`;
        const params = new URLSearchParams();
        if (city) params.append('city', city);
        if (lat) {
            params.append('lat', lat);
            params.append('lon', lon);
        }

        // Construct query URL
        const queryUrl = `${url}?${params.toString()}`;
        console.log("Fetching:", queryUrl); // Debugging

        // Mocking Request for now until backend is ready or if disconnected
        // Remove this mock block when connecting to real backend
        /*
        const data = await mockOpenMeteoResponse(city || "My Location");
        */

        // Real Fetch
        const response = await fetch(queryUrl);
        if (!response.ok) throw new Error(`API Error: ${response.status}`);
        const data = await response.json();

        state.currentCity = data.city || city || "Unknown Location";
        state.weatherData = data;

        addToHistory(state.currentCity);
        renderWeather(data);
        updateFavoriteBtn();

    } catch (err) {
        console.error(err);
        showError("Failed to fetch weather data. " + err.message);
    }
}

function renderWeather(data) {
    weatherDisplay.classList.remove('hidden');

    // Current
    document.getElementById('city-name').textContent = data.city;
    document.getElementById('current-temp').textContent = data.current.temperature;
    document.getElementById('current-wind').textContent = data.current.wind_speed;
    document.getElementById('current-precip').textContent = data.current.precipitation || 0;

    // Icon mapping (taking the code from forecast[0] or we would need it from current but open-meteo proxy might need update, 
    // actually our backend returns current: {..., temperature...} but maybe not code.
    // Let's check backend/action.js. Ah, current only has temp, wind, precip. 
    // We should probably infer it or strict checking.
    // Wait, the backend action.js DOES NOT return weather_code for current! 
    // It returns: current: { temperature_2m, precipitation, wind_speed_10m }. 
    // We need to update backend to return weather_code for current too.
    // FOR NOW: Let's use the first day's forecast code as a proxy for "today" if missing, 
    // OR just update the backend logic in next step. I'll update backend logic first.
    // Actually, I will implement the mapping function first.

    // We will inject the icon into DOM. 
    const iconContainer = document.getElementById('current-icon');
    if (iconContainer) {
        // We need current weather code. I will assume it is available or I will add it.
        // Let's assume data.current.weather_code exists (I will add it to backend next).
        iconContainer.textContent = getWeatherIcon(data.current.weather_code || data.forecast[0].condition_code);
    }

    const cacheBadge = document.getElementById('cache-badge');
    if (data.source === 'cache') {
        cacheBadge.classList.remove('hidden');
    } else {
        cacheBadge.classList.add('hidden');
    }

    // Forecast
    const grid = document.getElementById('forecast-grid');
    grid.innerHTML = '';

    data.forecast.forEach(day => {
        const card = document.createElement('div');
        card.className = 'forecast-card';
        // Simple date formatting
        const dateObj = new Date(day.date);
        const dateStr = dateObj.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
        const icon = getWeatherIcon(day.condition_code);

        card.innerHTML = `
            <div class="forecast-date">${dateStr}</div>
            <div class="forecast-icon">${icon}</div>
            <div class="forecast-temp">${day.min}° / ${day.max}°</div>
        `;
        grid.appendChild(card);
    });
}

// --- Helpers ---
function getWeatherIcon(code) {
    // WMO Weather interpretation codes (https://open-meteo.com/en/docs)
    // 0: Clear sky
    if (code === 0) return '☀️';
    // 1, 2, 3: Mainly clear, partly cloudy, and overcast
    if ([1, 2].includes(code)) return '⛅';
    if (code === 3) return '☁️';
    // 45, 48: Fog
    if ([45, 48].includes(code)) return '🌫️';
    // 51-55: Drizzle, 61-65: Rain, 80-82: Showers
    if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code)) return '🌧️';
    // 71-77, 85-86: Snow
    if ([71, 73, 75, 77, 85, 86].includes(code)) return '🌨️';
    // 95-99: Thunderstorm
    if ([95, 96, 99].includes(code)) return '⛈️';

    return '🌡️'; // Fallback
}

// --- State Management ---
function addToHistory(city) {
    // Remove if exists to push to top
    state.history = state.history.filter(c => c.toLowerCase() !== city.toLowerCase());
    state.history.unshift(city);
    if (state.history.length > 10) state.history.pop();

    localStorage.setItem('weather_history', JSON.stringify(state.history));
    renderHistory();
}

function toggleFavorite() {
    if (!state.currentCity) return;
    const idx = state.favorites.indexOf(state.currentCity);
    if (idx === -1) {
        state.favorites.push(state.currentCity);
    } else {
        state.favorites.splice(idx, 1);
    }
    localStorage.setItem('weather_favorites', JSON.stringify(state.favorites));
    updateFavoriteBtn();
    renderFavorites();
}

function updateFavoriteBtn() {
    if (state.favorites.includes(state.currentCity)) {
        favoriteBtn.textContent = '★'; // Filled star
        favoriteBtn.classList.add('active');
    } else {
        favoriteBtn.textContent = '☆'; // Empty star
        favoriteBtn.classList.remove('active');
    }
}

// --- Rendering Lists ---
function renderList(listId, items, emptyMsg) {
    const list = document.getElementById(listId);
    list.innerHTML = '';
    if (items.length === 0) {
        list.innerHTML = `<li class="empty-state">${emptyMsg}</li>`;
        return;
    }
    items.forEach(item => {
        const li = document.createElement('li');
        li.textContent = item;
        li.onclick = () => {
            cityInput.value = item;
            handleSearch(item);
        };
        list.appendChild(li);
    });
}

function renderFavorites() { renderList('favorites-list', state.favorites, 'No favorites added'); }
function renderHistory() { renderList('history-list', state.history, 'No recent history'); }

function showError(msg) {
    if (msg) {
        errorMsg.textContent = msg;
        errorMsg.classList.remove('hidden');
    } else {
        errorMsg.classList.add('hidden');
    }
}

// --- Mock Data Helper (for development) ---
/*
async function mockOpenMeteoResponse(city) {
    return new Promise(resolve => {
        setTimeout(() => {
            resolve({
                city: city,
                source: 'mock',
                current: { temperature: 22, wind_speed: 15, precipitation: 0 },
                forecast: [
                    { date: '2023-10-25', min: 10, max: 20 },
                    { date: '2023-10-26', min: 12, max: 23 },
                    { date: '2023-10-27', min: 11, max: 21 },
                ]
            });
        }, 500);
    });
}
*/

init();
