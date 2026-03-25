const cron = require("node-cron");
const axios = require("axios");

const PORT = process.env.PORT || 5000;
const HOST = process.env.BACKEND_HOST || "localhost";
const baseUrl =
  process.env.BACKEND_BASE_URL || `http://${HOST}:${PORT}`;

cron.schedule("50 09 * * *", async () => {
  try {
    console.log("Triggering /daily-fact/send API at 3:47 PM...");
    const { data } = await axios.post(`${baseUrl}/api/facts/send`, {});
    console.log("Daily fact API response:", data);
  } catch (err) {
    console.error("Failed to call /daily-fact/send:", err.message);
  }
}, {
  timezone: "Asia/Kolkata"
});