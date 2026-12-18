#!/usr/bin/env node
// Regression tests for visitor images: optimizer use, optimizer outages,
// hosts outside the allowlist and URL changes.
const fs = require('node:fs')
const Module = require('node:module')
const ts = require('typescript')
const assert = require('node:assert/strict')
const React = require('react')
const { create, act } = require('react-test-renderer')
require('./register-typescript.cjs')
require.extensions['.tsx'] = (module, filename) => {
  module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText, filename)
}
// Expose the props sent to next/image; actual HTTP delivery is tested separately.
const load = Module._load
const app = { dataSaver: false }
Module._load = function (id, ...args) {
  if (id === 'next/image') return { __esModule: true, default: (props) => React.createElement('img', props) }
  // SmartImage নিজের কোয়ালিটি সিদ্ধান্তের জন্য অ্যাপ কনটেক্সট পড়ে; এখানে নকল
  if (id === '@/components/Providers') return { useApp: () => ({ dataSaver: app.dataSaver }) }
  return load.call(this, id, ...args)
}
const { canOptimizeImage, isAllowedImageHost } = require('../lib/image-hosts.mjs')
const SmartImage = require('../components/SmartImage.tsx').default
Module._load = load
globalThis.IS_REACT_ACT_ENVIRONMENT = true

async function main() {
  let renderer
  const render = async (props) => {
    await act(() => {
      const element = React.createElement(SmartImage, { alt: 'দোয়েল', width: 600, height: 400, ...props })
      if (renderer) renderer.update(element)
      else renderer = create(element)
    })
  }
  const image = () => renderer.root.findByType('img')
  const fail = async () => act(() => image().props.onError({ type: 'error' }))
  const noImage = () => assert.equal(renderer.root.findAllByType('img').length, 0)

  // ---- হোস্ট অনুমতি ----
  assert.equal(isAllowedImageHost('upload.wikimedia.org'), true)
  assert.equal(isAllowedImageHost('thumb.wikimedia.org'), true)
  assert.equal(isAllowedImageHost('pub-abc123.r2.dev'), true)
  assert.equal(isAllowedImageHost('images.example.org'), false)
  assert.equal(isAllowedImageHost('upload.wikimedia.org.evil.com'), false)
  assert.equal(canOptimizeImage('/seed/prani/doyel.jpg'), true)
  assert.equal(canOptimizeImage('https://upload.wikimedia.org/a.jpg'), true)
  assert.equal(canOptimizeImage('http://upload.wikimedia.org/a.jpg'), false, 'https only')
  assert.equal(canOptimizeImage('//evil.example/a.jpg'), false)
  assert.equal(canOptimizeImage('data:image/png;base64,AAAA'), false)
  assert.equal(canOptimizeImage('blob:https://x/y'), false)
  assert.equal(canOptimizeImage(undefined), false)

  // ---- বান্ডেল করা ছবি: অপ্টিমাইজারে যায়, ব্যর্থ হলে মূলটিতে ফেরে ----
  await render({ src: '/seed/prani/doyel.jpg' })
  assert.equal(image().props.unoptimized, false, 'bundled animals go through the optimizer')
  assert.equal(image().props.quality, 75)
  await fail()
  assert.equal(image().props.unoptimized, true, 'optimizer failure retries the original')
  assert.equal(image().props.src, '/seed/prani/doyel.jpg')
  await fail()
  noImage()

  await render({ src: '/seed/udbhid/am.jpg' })
  assert.equal(image().props.unoptimized, false, 'bundled plants go through the optimizer')

  // ---- ডেটা সাশ্রয়ী মোডে মান কম ----
  app.dataSaver = true
  await render({ src: '/seed/udbhid/am.jpg' })
  assert.equal(image().props.quality, 50)
  app.dataSaver = false

  // ---- অনুমোদিত দূরের ছবি ----
  let errors = 0
  const remote = { src: 'https://upload.wikimedia.org/wikipedia/commons/a/bird.jpg', onError: () => errors++ }
  await render(remote)
  assert.equal(image().props.unoptimized, false)
  await fail()
  assert.equal(image().props.unoptimized, true, 'optimizer failure retries the original')
  assert.equal(image().props.src, remote.src)
  assert.equal(errors, 0, 'recoverable error is not terminal')
  await fail()
  noImage()
  assert.equal(errors, 1)

  // ---- অনুমতির বাইরের হোস্ট: সরাসরি <img>, অপ্টিমাইজারের এরর নেই ----
  await render({ src: 'https://images.example.org/bird.jpg' })
  assert.equal(image().props.unoptimized, undefined, 'plain img, not next/image')
  assert.equal(image().props.src, 'https://images.example.org/bird.jpg')
  assert.equal(image().props.referrerPolicy, 'no-referrer')
  await fail()
  noImage()

  // ---- নতুন URL এলে আগের ব্যর্থতা ভুলে যায় ----
  await render({ src: '/seed/prani/doyel.jpg' })
  assert.equal(image().props.src, '/seed/prani/doyel.jpg', 'new source recovers from failed image')
  await fail()
  await fail()
  noImage()
  await render({})
  noImage()
  await render({ src: '/seed/udbhid/am.jpg' })
  assert.equal(image().props.src, '/seed/udbhid/am.jpg', 'empty source can become available')

  // ---- কলারের স্পষ্ট অপ্টিমাইজ-বন্ধ ----
  await render({ src: '/uploads/test.jpg', unoptimized: true })
  assert.equal(image().props.unoptimized, true)
  await fail()
  noImage()
  await act(() => renderer.unmount())
  console.log('SmartImage: optimizer use, original-URL retry, host allowlist, terminal fallback, URL reset and caller opt-out passed.')
}
main().catch((error) => { console.error(error); process.exitCode = 1 })
