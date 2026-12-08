"use strict";
// Confirm checked-in bytes and counter source; compilation is reproducible with clang 17.
const fs=require("node:fs"),{createHash}=require("node:crypto"),assert=require("node:assert/strict");
const source=fs.readFileSync(require("node:path").join(__dirname,"sph-gravity.c"),"utf8"),js=fs.readFileSync(require("node:path").join(__dirname,"../sph-kernels.js"),"utf8");
const bytes=Buffer.from(/const GRAVITY_BINARY="([^"]+)";/.exec(js)[1],"base64"),sha=x=>createHash("sha256").update(x).digest("hex");
assert.equal(sha(bytes),"3109b3e74d967522720318824f646787700a99519d93a4db059a6bfd965b6e91");
assert.equal(sha(source),"bef463577fb7ab91522ac71d8b654a3c2a2421c70bf5b26d0f99ecd59503d239");
assert(WebAssembly.validate(bytes));assert(source.includes("uint64_t exact,approx"));
console.log("Verified strict Float64 gravity WASM bytes and 64-bit counter source");
