// Minimal loader for read-only seed imports in Node maintenance scripts.
const fs = require('node:fs')
const path = require('node:path')
const Module = require('node:module')
const ts = require('typescript')
const root = path.resolve(__dirname, '..')
const resolve = Module._resolveFilename
Module._resolveFilename = function (id, ...args) {
  return resolve.call(this, id.startsWith('@/') ? path.join(root, id.slice(2)) : id, ...args)
}
require.extensions['.ts'] = (module, filename) => {
  module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      // Next.js-এর tsconfig-এর মতোই — `import path from 'node:path'`-এর মতো
      // ডিফল্ট-ইম্পোর্ট সাপোর্ট ছাড়া json.ts-এর মতো মডিউল লোড হয় না।
      esModuleInterop: true,
      allowSyntheticDefaultImports: true,
    },
  }).outputText, filename)
}
