# Przewodnik do Prezentacji Projektu "Cloud Weather"

## 1. Co robi aplikacja? (Opis dla prowadzącego)

"Cloud Weather" to bezserwerowa (serverless), chmurowa aplikacja pogodowa, zbudowana w architekturze mikroserwisów przy użyciu darmowych usług IBM Cloud.

**Główny cel:** Pokazać integrację usług chmurowych (Baza danych, FaaS, Storage) bez stawiania ani jednego wirtualnego serwera (VM).

**Jak to działa (User Flow):**
1. Użytkownik wchodzi na stronę (hostowaną statycznie na **IBM Cloud Object Storage**).
2. Wpisuje miasto (np. "Warszawa") i klika szukaj.
3. Frontend wysyła zapytanie do naszego Backendu (**IBM Cloud Functions** lub **Code Engine**).
4. **Backend (Logika):**
   - Najpierw sprawdza bazę danych **IBM Cloudant (NoSQL)**, czy mamy świeżą pogodę dla tego miasta (Cache).
   - Jeśli tak -> zwraca wynik z bazy (szybko, oszczędza API).
   - Jeśli nie -> odpytuje zewnętrzne darmowe API (Open-Meteo), pobiera dane, zapisuje je w bazie Cloudant (na przyszłość) i zwraca użytkownikowi.
5. Wszystko jest logowane w **IBM Log Analysis** (możemy śledzić błędy i ruch).

---

## 2. Architektura i "Dlaczego IBM Cloud?" (Kluczowe punkty)

Podczas prezentacji warto podkreślić te punkty, żeby "sprzedać" projekt jako inżynierski:

*   **Serverless (Bezserwerowość)**: Nie płacimy za działanie serwera 24/7, tylko za konkretne wywołania funkcji (milisekundy). Idealne dla aplikacji o nieregularnym ruchu.
*   **Cache-Aside Pattern (Wzorzec Cache)**: Zaimplementowaliśmy inteligenty mechanizm buforowania. Dzięki Cloudantowi nie "spamujemy" zewnętrznego API pogodowego. To zwiększa wydajność i odporność na awarie.
*   **Architektura 3-warstwowa w chmurze**:
    1.  **Warstwa Prezentacji**: Cloud Object Storage (tani hosting plików statycznych).
    2.  **Warstwa Logiki**: Cloud Functions (skalowalna logika biznesowa).
    3.  **Warstwa Danych**: Cloudant (skalowalna baza dokumentowa JSON).
*   **Darmowy Tier (Lite)**: Całość mieści się w darmowych limitach IBM, co jest idealne dla startupów/studentów (Zero Cost Architecture).

---

## 3. Ściąga z Kodu (Co powiedzieć o konkretnych linijkach)

### Backend (`backend/action.js`) - Serce systemu

**Początek pliku:**
*   `const { CloudantV1 }...`: Importujemy biblioteki IBM SDK, żeby łatwo łączyć się z bazą.
*   `const CACHE_TTL_MS = 10 * 60 * 1000`: Tutaj ustalamy, że dane są "świeże" przez 10 minut.

**Funkcja `main(params)`:**
To jest główny punkt wejścia (entry point) dla IBM Cloud Functions.

1.  **Inicjalizacja Bazy:**
    ```javascript
    cloudant = CloudantV1.newInstance(...)
    ```
    *Komentarz*: "Tutaj nawiązujemy bezpieczne połączenie z bazą Cloudant używając klucza API (API Key) przekazanego w zmiennych środowiskowych. Nie trzymamy haseł w kodzie!"

2.  **Sprawdzanie Cache (Krok 1):**
    ```javascript
    const doc = await cloudant.getDocument(...)
    if (doc && ... < TTL) return ...
    ```
    *Komentarz*: "Zanim zapytamy API pogody, sprawdzamy w bazie Cloudant czy już ktoś nie pytał o to miasto w ciągu ostatnich 10 minut. Jeśli tak, zwracamy dane z bazy. To nasz 'Cache Hit'."

3.  **Geocoding (Krok 2):**
    ```javascript
    axios.get(geoUrl)
    ```
    *Komentarz*: "Jeśli nie ma w cache, musimy zamienić nazwę miasta na współrzędne geograficzne (Lat/Lon) używając Geocoding API."

4.  **Pobranie Pogody (Krok 3):**
    ```javascript
    axios.get(weatherUrl)
    ```
    *Komentarz*: "Teraz pobieramy właściwą prognozę z Open-Meteo."

5.  **Zapis do Bazy (Krok 5):**
    ```javascript
    await cloudant.postDocument(...)
    ```
    *Komentarz*: "Najważniejszy moment – zapisujemy pobraną odpowiedź do bazy Cloudant. Dzięki temu następne zapytanie o to miasto będzie obsłużone przez Cache."

### Frontend (`frontend/app.js`) - To co widzi użytkownik

**Funkcja `handleSearch`:**
*   `fetch(window.BACKEND_URL + ...)`:
    *Komentarz*: "Frontend jest 'głupi’ – nie liczy nic sam, tylko wysyła zapytanie do naszej Chmury (IBM Functions). Dzięki temu nie ujawniamy kluczy API na froncie."

**Funkcja `getWeatherIcon`:**
*   `if (code === 0) return '☀️'`:
    *Komentarz*: "Mapujemy kody pogodowe WMO (standard światowy) na proste emoji, żeby interfejs był czytelny."

---

## 4. O co może zapytać egzaminator?

**Q: Co sięstanie jak API pogody przestanie działać?**
A: Jeśli mamy dane w Cache (Cloudant), aplikacja nadal zwróci wynik dla miast, które były niedawno wyszukiwane. To zwiększa niezawodność (Resilience).

**Q: Jak to skaluje? Co jak wejdzie 1000 osób naraz?**
A: IBM Cloud Functions automatycznie skaluje się, tworząc nowe instancje funkcji dla każdego zapytania (lub kolejki). Cloud Object Storage i Cloudant też są usługami zarządzanymi (Managed Services), które skalują się same. Nie musimy nic konfigurować.

**Q: Gdzie są logi?**
A: Używamy IBM Log Analysis. Każde wywołanie funkcji (`console.log`) ląduje w centralnym systemie logowania, gdzie możemy je filtrować i analizować.
