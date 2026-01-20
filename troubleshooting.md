# Troubleshooting Checklist

## 1. CORS Errors (Frontend cannot reach Backend)
- **Symptom**: Browser console shows `Access-Control-Allow-Origin` error.
- **Fix**:
    - Ensure `backend/action.js` returns headers: `Access-Control-Allow-Origin: *`.
    - If using **Web Action**, ensure the URL you are calling does NOT have `.json` if it causes issues, or vise-versa (IBM Functions sometimes behaves differently with extensions).
    - Check if "Web Action" is enabled in the IBM Console Endpoint tab.

## 2. "Authentication Failed" (Cloudant)
- **Symptom**: Backend logs `Error: params.apikey is required` or 401 Unauthorized.
- **Fix**:
    - Did you create the Service Credential in Cloudant dashboard?
    - Did you add `CLOUDANT_URL` and `CLOUDANT_APIKEY` to the **Parameters** section of your Cloud Function?
    - **Important**: Make sure there are no trailing spaces in the parameter values.

## 3. "City not found" in Backend
- **Symptom**: API returns 404.
- **Fix**:
    - Check the spelling of the city.
    - Open-Meteo Geocoding might be down (rare). Check `https://geocoding-api.open-meteo.com/v1/search?name=London`.

## 4. Frontend is Blank / 404
- **Symptom**: Object Storage URL returns Access Denied.
- **Fix**:
    - Ensure your Object Storage bucket objects have "Public Access" enabled.
    - Or ensure "Static Website Hosting" is correctly configured and you are using the *website endpoint*, not the REST API endpoint.

## 5. Caching not working
- **Symptom**: Every request says `source: api`.
- **Fix**:
    - Check Cloudant `weather_cache` database. Are documents being created?
    - If not, check logs for "Save failed".
    - Check if `CACHE_TTL_MS` in `action.js` is too small (default 10 mins).
