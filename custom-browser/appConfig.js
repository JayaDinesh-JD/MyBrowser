// appConfig.js
//
// Fill these in after you've:
//   1. Created an OAuth Client ID in Google Cloud Console (type: "Desktop app")
//      -> see backend/README.md for the exact steps.
//   2. Started (or deployed) the backend server from the /backend folder.

module.exports = {
  GOOGLE_CLIENT_ID: 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com',
  // While testing locally, the backend runs on http://localhost:4000 by default.
  // Change this to your deployed backend's URL once you host it somewhere.
  BACKEND_URL: 'http://localhost:4000'
};
