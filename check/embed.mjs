// Gives the check the numbers for a list of texts: JSON in, JSON out. It runs on its own,
// because the model won't load in the process that holds the check's simulated browser window.
import { embed, closeModel } from "../server/ai/embed.js";

let input = "";
for await (const chunk of process.stdin) input += chunk;
const out = [];
for (const text of JSON.parse(input)) out.push(await embed(text));
await closeModel();
process.stdout.write(JSON.stringify(out));
