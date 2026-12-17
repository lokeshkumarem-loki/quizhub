// Backend API base URL.
//  - Served by the Express backend itself (localhost:5000): same origin.
//  - Opened from a static server (e.g. Live Server on :5500): talk to localhost:5000.
//  - Deployed (Netlify): set PRODUCTION_API_URL to your Render/Railway URL + /api.
(function () {
  var PRODUCTION_API_URL = "https://quizhub-rxav.onrender.com/api";
  var h = location.hostname,
    p = location.port;
  var api =
    h === "localhost" || h === "127.0.0.1"
      ? p === "5000"
        ? "/api"
        : "http://localhost:5000/api"
      : PRODUCTION_API_URL;
  window.APP_CONFIG = { API_BASE_URL: api };
})();
