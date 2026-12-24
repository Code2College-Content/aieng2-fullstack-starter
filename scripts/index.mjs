// npm run index: gives every post in your database a vector, made from the text indexPost indexes now.
// wait for the model to load the first time (a few seconds).
const { indexAll } = await import("../server/ai/index.js");
const { closeModel } = await import("../server/ai/embed.js");
const all = !process.argv.includes("--missing");
const started = Date.now();
try {
  const { indexed, total } = await indexAll({ all, log: (s) => console.log("  " + s) });
  console.log("Indexed " + indexed + " posts. " + total + " posts have a vector. (" + ((Date.now() - started) / 1000).toFixed(1) + " s)");
} catch (error) {
  if (/no such table/.test(error.message)) console.log("The database has no tables yet. Run npm run db:reset first.");
  else console.log("Indexing stopped: " + error.message);
  process.exitCode = 1;
}
await closeModel();
