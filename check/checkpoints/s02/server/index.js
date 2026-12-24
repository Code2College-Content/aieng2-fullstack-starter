// Starts your API on port 3001 (npm run dev does this for you).
import { app } from "./app.js";

const port = Number(process.env.PORT || 3001);
// 127.0.0.1 is this computer only. Your page reaches the API through /api, so nothing else needs to.
app.listen(port, "127.0.0.1", () => console.log("API ready on port " + port));
