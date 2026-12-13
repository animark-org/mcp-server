#!/usr/bin/env node
import { main } from "../dist/index.js";

main(process.argv.slice(2)).catch((e) => {
  process.stderr.write(`[animark-mcp] fatal: ${e instanceof Error ? e.message : String(e)}\n`);
  process.exit(1);
});
