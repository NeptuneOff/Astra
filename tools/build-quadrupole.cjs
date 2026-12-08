"use strict";
// Rebuild the embedded browser binary from the canonical C source.
// Explicit --write is required to update the checked-in module.
const fs=require("node:fs"),os=require("node:os"),path=require("node:path"),{execFileSync}=require("node:child_process"),{createHash}=require("node:crypto");
const root=path.resolve(__dirname,".."),target=path.join(root,"sph-quadrupole.js"),dir=fs.mkdtempSync(path.join(os.tmpdir(),"astra-quad-"));
try{
 const file=path.join(dir,"quad.wasm"),clang=process.env.CLANG||"clang";
 execFileSync(clang,["--target=wasm32","-O3","-ffp-contract=off","-fno-fast-math","-fno-math-errno","-ffreestanding","-nostdlib","-Wl,--no-entry","-Wl,-z,stack-size=131072","-Wl,--export=quadrupole_flat","-Wl,--export=__heap_base","-Wl,--export-memory","-Wl,--strip-all","-o",file,path.join(root,"tools/sph-quadrupole.c")],{stdio:"inherit"});
 const bytes=fs.readFileSync(file),sha=b=>createHash("sha256").update(b).digest("hex"),source=fs.readFileSync(target,"utf8"),pattern=/const BINARY="([^"]+)";/,old=Buffer.from(pattern.exec(source)[1],"base64");
 if(!WebAssembly.validate(bytes)||!WebAssembly.validate(old))throw Error("Invalid WASM binary");
 if(process.argv.includes("--write"))fs.writeFileSync(target,source.replace(pattern,'const BINARY="'+bytes.toString("base64")+'";'));
 if(process.argv.includes("--verify")){if(!bytes.equals(old))throw Error("Compiler output differs; use the documented compiler version, or run exact numerical parity checks before rebuilding")}
 console.log(JSON.stringify({compiler:execFileSync(clang,["--version"],{encoding:"utf8"}).split("\n")[0],compiledSha256:sha(bytes),embeddedSha256:sha(old),byteIdentical:bytes.equals(old),written:process.argv.includes("--write")}));
}finally{fs.rmSync(dir,{recursive:true,force:true})}
