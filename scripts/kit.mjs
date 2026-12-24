// npm run kit: prints the known answers for every function in server/ai/kit.js you've written.
import { runKit } from "../server/ai/kit_check.js";

const rows = await runKit();
for (const row of rows) {
  if (!row.written) {
    console.log(row.name.padEnd(11) + " not written yet (session " + row.session + ", step " + row.step + ")");
    continue;
  }
  for (const line of row.lines) {
    console.log((line.ok ? "ok  " : "no  ") + line.label + " = " + line.got + (line.ok ? "" : "   (expected " + line.want + ")"));
  }
}
process.exit(0);
