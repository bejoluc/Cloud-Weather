# Cloud Weather - Deployment Guide

This guide will walk you through deploying the WeatherHub application to IBM Cloud using Free/Lite tier services.

## Prerequisites
- An active IBM Cloud account (Pay-As-You-Go with Credit Card is recommended to unlock all Lite plans, but many work on purely free accounts too).
- IBM Cloud CLI installed (optional, but recommended) OR use the IBM Cloud Console (web UI).
- `git` installed locally.

---

## Step 1: Create Database (IBM Cloudant)

1. Log in to [IBM Cloud Console](https://cloud.ibm.com/).
2. Go to **Catalog** and search for **Cloudant**.
3. Select **Cloudant** and choose the **Lite** plan (Free).
    - **Instance Name**: `WeatherHub-DB`
    - **Region**: Choose one close to you (e.g., Frankfurt or Dallas).
4. Click **Create**.
5. Once active, open the instance and go to **Service Credentials**.
6. Click **New credential**. Example name: `backend-key`.
7. Expand the new credential and copy:
    - `apikey`
    - `url`
    - **Save these for Step 3.**
8. Go to **Launch Dashboard** (Cloudant UI).
9. Click **Create Database**. Create three databases:
    - `weather_cache` (Select "Partitioned": No)
    - `weather_history` (Select "Partitioned": No)
    - `weather_favorites` (Select "Partitioned": No)

---

## Step 2: Create App ID (Authentication) - Optional but Recommended

1. Go to **Catalog** -> Search for **App ID**.
2. Select **Lite** plan and **Create**.
3. Go to **Manage Authentication** -> **Authentication Settings**.
    - Add **Web URL** (you will update this later with your frontend URL).
4. Go to **Identity Providers**: Enable **Google** or **Cloud Directory** (Email/Password).
    - For simple testing, enable **Anonymous**.

---

## Step 3: Deploy Backend (IBM Cloud Functions)

1. Go to **Catalog** -> **Cloud Functions** (or search "Functions").
2. Click **Create** -> **Action**.
    - **Name**: `weather-api`
    - **Package**: `(Default Package)`
    - **Runtime**: `Node.js 18` (or latest).
3. Paste the content of `backend/action.js` into the editor.
4. Go to **Parameters** (side menu). Add the Cloudant credentials:
    - `CLOUDANT_URL`: *(paste from Step 1)*
    - `CLOUDANT_APIKEY`: *(paste from Step 1)*
5. Go to **Endpoints** (side menu).
    - Check **Enable as Web Action**.
    - **Save**.
    - Copy the **Public URL** (ends in `.json` usually, or just the base path).
    - **Note**: You might need to add `.json` extension when calling it if it's strict, but usually the web action URL works directly.
6. **Test it**: Click **Invoke** (you might need to add input `{"city":"London"}` in the "Change Input" tab).
    - You should see a JSON response.

---

## Step 4: Configure & Deploy Frontend (Cloud Object Storage)

1. **Update Frontend Config**:
    - Open `frontend/index.html` locally.
    - Find `window.BACKEND_URL = '...'`.
    - Replace with the **Public URL** of your Cloud Function (Step 3).
2. **Create Object Storage**:
    - Catalog -> **Object Storage** -> **Lite** plan -> **Create**.
    - Click **Create Bucket** -> **Customize your bucket**.
    - **Name**: Unique name (e.g., `weatherhub-frontend-student123`).
    - **Resiliency**: Regional.
    - **Class**: Smart Tier or Standard.
    - **Scroll down to "Static website hosting"**:
        - This feature might require the **Standard** plan (which has a Free Tier limit). If Lite doesn't allow it, simply **upload files** and set them to "Public Access".
        - *Alternative for Lite*: Set Access Control to "Public Access" for the bucket objects.
3. **Upload Files**:
    - Upload `index.html`, `style.css`, `app.js`.
4. **Enable Public Access**:
    - Go to **Permissions** / **Access Policies**.
    - Or simpler: Go to bucket configuration -> **Static website hosting** (if available).
    - If "Static website hosting" is enabled, copy the **Endpoint/URL**.
    - If not, go to the uploaded `index.html` -> Click the **three dots** -> **Share** / **Public URL**.
5. **CORS (Important)**:
    - If your frontend cannot call the backend, create a CORS configuration on your Cloud Bucket (under Configuration -> CORS).
    - OR enable CORS in your Cloud Function (the code already includes `Access-Control-Allow-Origin: *`).

---

## Step 5: Monitoring & Logs

1. **Log Analysis**:
    - Catalog -> **Log Analysis** -> **Lite**.
    - Configure it to listen to your **Cloud Functions** region.
    - Go to **View Logs** to see the `[REQ]` logs from your code.
2. **Monitoring**:
    - Catalog -> **Monitoring** -> **Lite**.
    - It will automatically pick up metrics from properly tagged resources and Node.js runtimes if the agent is installed (easier with Code Engine).
    - For Functions, you rely mostly on the built-in "Monitor" tab in the Functions dashboard.

---

## Step 6: Final Verification

1. Open the Frontend URL.
2. Search for `Paris`.
3. Check Cloudant `weather_cache` -> You should see a new document.
4. Search `Paris` again -> Fast response (Served from cache).
5. Check Log Analysis -> See the logs.

**Troubleshooting**: See `troubleshooting.md`
