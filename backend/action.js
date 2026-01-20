/**
 * Cloud Weather Backend Action
 * 
 * Logic:
 * 1. Check Input (City or Lat/Lon)
 * 2. Check Cloudant Cache (skipped if no init)
 * 3. Fetch from Open-Meteo (Geocoding -> Weather)
 * 4. Cache & History in Cloudant (skipped if no init)
 * 5. Return JSON
 */

const axios = require('axios');
const { CloudantV1 } = require('@ibm-cloud/cloudant');
const { IamAuthenticator } = require('ibm-cloud-sdk-core');

// Constants
const CACHE_DB = 'weather_cache';
const HISTORY_DB = 'weather_history';
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

async function main(params) {
    const startTime = Date.now();
    let city = params.city || 'Warsaw'; // Default
    let lat = params.lat;
    let lon = params.lon;

    // Normalize city
    city = city.trim();

    // Initialize Cloudant (Graceful fallback if missing creds)
    let cloudant = null;
    if (params.CLOUDANT_APIKEY || params.apikey) {
        try {
            cloudant = CloudantV1.newInstance({
                authenticator: new IamAuthenticator({ apikey: params.CLOUDANT_APIKEY || params.apikey }),
                serviceUrl: params.CLOUDANT_URL || params.url
            });
        } catch (e) {
            console.warn("[WARN] Failed to init Cloudant:", e.message);
        }
    } else {
        console.warn("[WARN] No Cloudant credentials provided. Running in passthrough mode (No Cache/History).");
    }

    console.log(`[REQ] Incoming request for: ${city} (Lat: ${lat}, Lon: ${lon})`);

    try {
        // 1. Check Cache (only if city is provided and exact match)
        // standardized ID for cache: "city_<lowercase_name>"
        const cacheId = `city_${city.toLowerCase().replace(/\s+/g, '_')}`;

        // Only check cache if cloudant is available
        if (cloudant) {
            try {
                const doc = await cloudant.getDocument({ db: CACHE_DB, docId: cacheId }).then(res => res.result);
                if (doc && (Date.now() - doc.timestamp < CACHE_TTL_MS)) {
                    console.log(`[CACHE] Hit for ${city}`);
                    let cachedData = doc.data;
                    cachedData.source = 'cache';

                    // Log access to history even on cache hit (optional, maybe distinct)
                    logHistory(cloudant, city, "CACHE_HIT");

                    return {
                        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
                        statusCode: 200,
                        body: cachedData
                    };
                }
            } catch (e) {
                // Ignore 404 (not found)
                if (e.status !== 404) console.error("[CACHE] Error checking cache:", e.message);
            }
        }

        // 2. Resolve Location if needed
        if (!lat || !lon) {
            console.log(`[API] Geocoding ${city}...`);
            const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
            const geoRes = await axios.get(geoUrl);

            if (!geoRes.data.results || geoRes.data.results.length === 0) {
                return errorResponse(404, "City not found");
            }

            const loc = geoRes.data.results[0];
            lat = loc.latitude;
            lon = loc.longitude;
            city = loc.name; // Use canonical name
        }

        // 3. Fetch Weather
        console.log(`[API] Fetching forecast for ${city} (${lat}, ${lon})...`);
        const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,precipitation,wind_speed_10m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`;

        const weatherRes = await axios.get(weatherUrl);
        const w = weatherRes.data;

        // 4. Transform Data
        const responsePayload = {
            city: city,
            latitude: lat,
            longitude: lon,
            source: 'api',
            current: {
                temperature: w.current.temperature_2m,
                wind_speed: w.current.wind_speed_10m,
                precipitation: w.current.precipitation,
                weather_code: w.current.weather_code
            },
            forecast: w.daily.time.map((date, i) => ({
                date: date,
                min: w.daily.temperature_2m_min[i],
                max: w.daily.temperature_2m_max[i],
                condition_code: w.daily.weather_code[i]
            }))
        };

        // 5. Save to Cache
        if (cloudant) {
            try {
                // Check if doc exists to update revision
                let rev = null;
                try {
                    const oldDoc = await cloudant.getDocument({ db: CACHE_DB, docId: cacheId }).then(res => res.result);
                    rev = oldDoc._rev;
                } catch (ignore) { }

                const cacheDoc = {
                    _id: cacheId,
                    _rev: rev, // undefined if new
                    timestamp: Date.now(),
                    data: responsePayload
                };

                await cloudant.postDocument({ db: CACHE_DB, document: cacheDoc });
                console.log(`[CACHE] Saved ${city}`);
            } catch (e) {
                console.error("[CACHE] Save failed:", e.message);
            }
        }

        // 6. Log History
        if (cloudant) logHistory(cloudant, city, "API_FETCH");

        return {
            headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
            statusCode: 200,
            body: responsePayload
        };

    } catch (err) {
        console.error("[ERROR]", err);
        return errorResponse(500, "Internal Server Error: " + err.message);
    }
}

// Sub-function to log history
async function logHistory(cloudant, city, status) {
    try {
        const doc = {
            city: city,
            timestamp: new Date().toISOString(),
            status: status,
            type: 'history_entry'
        };
        await cloudant.postDocument({ db: HISTORY_DB, document: doc });
    } catch (e) {
        console.error("[HISTORY] Log failed:", e.message);
    }
}

function errorResponse(code, msg) {
    return {
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
        statusCode: code,
        body: { error: msg }
    };
}

// For local testing (optional) or Code Engine (if wrapped in Express later)
global.main = main;
module.exports = { main };
