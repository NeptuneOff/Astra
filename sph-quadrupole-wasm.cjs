"use strict";
const fs=require("node:fs"),path=require("node:path"),Q=require("./sph-quadrupole.js");
function createQuadrupole(binary=path.join(__dirname,"sph-quadrupole.wasm")){return Q.createQuadrupoleFromBytes(fs.readFileSync(binary))}
module.exports={createQuadrupole};
