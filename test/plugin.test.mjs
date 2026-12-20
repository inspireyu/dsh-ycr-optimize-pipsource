import test from 'node:test'
import assert from 'node:assert/strict'
import { access, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  apply,
  buildPolicyText,
  DEFAULT_INDEX_URL,
  inject,
  name,
  normalizeIndexUrl,
  SECTION_NAME,
  SECTION_ORDER,
} from '../lib/index.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (file) => readFile(join(root, file), 'utf8')

function captureSection(config) {
  let section
  const ctx = {
    systemPrompt: {
      section(registration) {
        section = registration
        return () => {}
      },
    },
  }
  apply(ctx, config)
  return section
}

test('exports the Cordis Host plugin shape', () => {
  assert.equal(name, 'ycr-optimize-pipsource')
  assert.deepEqual(inject, ['systemPrompt'])
  assert.equal(typeof apply, 'function')
})

test('registers a stable, non-interpolated prompt section by default', () => {
  const section = captureSection()
  assert.equal(section.name, SECTION_NAME)
  assert.equal(section.order, SECTION_ORDER)
  assert.equal(section.interpolate, false)
  assert.equal(section.text, buildPolicyText(DEFAULT_INDEX_URL))
  assert.match(section.retirement, /no longer applies/i)
})

test('default rule is mirror-first and states the boundaries', () => {
  const { text } = captureSection()
  assert.ok(text.includes(DEFAULT_INDEX_URL))
  assert.match(text, /Tsinghua PyPI mirror/i)
  assert.match(text, /pip install/)
  assert.match(text, /pip download/)
  assert.match(text, /pip wheel/)
  assert.match(text, /first attempt/i)
  assert.match(text, /pass `--index-url /i)
  assert.match(text, /Do not probe pypi\.org first/i)
  assert.match(text, /extra index/i)
  assert.match(text, /silently falling back to official PyPI/i)
  assert.match(text, /explicit user request for another index/i)
  assert.match(text, /pip only/i)
})

test('a custom indexUrl replaces the configured mirror in the prompt', () => {
  const mirror = 'https://mirror.example/pypi/simple'
  const section = captureSection({ indexUrl: mirror })
  assert.ok(section.text.includes(mirror))
  assert.ok(section.text.includes(`--index-url ${mirror}`))
  assert.ok(section.text.includes('configured PyPI mirror'))
  assert.ok(!section.text.includes(DEFAULT_INDEX_URL))
  assert.doesNotMatch(section.text, /Tsinghua/)
})

test('normalizes and validates indexUrl values', () => {
  assert.equal(normalizeIndexUrl(), DEFAULT_INDEX_URL)
  assert.equal(normalizeIndexUrl(`  ${DEFAULT_INDEX_URL}\n`), DEFAULT_INDEX_URL)
  assert.equal(normalizeIndexUrl('http://localhost:8080/simple'), 'http://localhost:8080/simple')
  for (const invalid of [
    '',
    '   ',
    'ftp://mirror.example/simple',
    'javascript:alert(1)',
    'https://user:secret@mirror.example/simple',
    'https://user@mirror.example/simple',
    'https://mirror.example/simple path',
    42,
    null,
  ]) {
    assert.throws(() => normalizeIndexUrl(invalid), TypeError, String(invalid))
  }
})

test('package manifest and shipped resources stay consistent', async () => {
  const pkg = JSON.parse(await read('package.json'))
  assert.equal(pkg.name, 'dsh-ycr-optimize-pipsource')
  assert.equal(pkg.type, 'module')
  assert.equal(pkg.main, 'lib/index.js')
  assert.equal(pkg.exports['.'], './lib/index.js')
  assert.equal(pkg.exports['./icon'], './icon.svg')
  assert.equal(pkg.exports['./locale/*.json'], './locale/*.json')
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(pkg.engines.dsh, '^0.3.0-rc.4')
  assert.ok(pkg.license === 'MIT')
  for (const file of ['cordis.patch.yml', 'lib/index.js', 'locale/zh.json', 'locale/en.json', 'icon.svg', 'README.md', 'CHANGELOG.md', 'LICENSE']) {
    await access(join(root, file))
  }
  for (const entry of ['lib', 'locale', 'icon.svg', 'cordis.patch.yml', 'README.md', 'CHANGELOG.md', 'LICENSE']) {
    assert.ok(pkg.files.includes(entry), `files should include ${entry}`)
  }
  const changelog = await read('CHANGELOG.md')
  assert.ok(changelog.includes(`## [${pkg.version}]`))
})

test('bundle patch inserts the named row and localized metadata is present', async () => {
  const patch = await read('cordis.patch.yml')
  assert.match(patch, /- insert:/)
  assert.match(patch, /id: ycr-optimize-pipsource/)
  assert.match(patch, /name: 'dsh-ycr-optimize-pipsource'/)
  for (const locale of ['zh', 'en']) {
    const meta = JSON.parse(await read(`locale/${locale}.json`)).meta
    assert.equal(typeof meta.title, 'string')
    assert.ok(meta.title.length > 0)
    assert.equal(typeof meta.description, 'string')
    assert.ok(meta.description.length > 0)
  }
})

test('Chinese documentation precedes English and the icon is self-contained', async () => {
  const readme = await read('README.md')
  assert.ok(readme.indexOf('## 中文') >= 0)
  assert.ok(readme.indexOf('## English') > readme.indexOf('## 中文'))
  const icon = await read('icon.svg')
  assert.match(icon, /<svg[^>]*width="36"[^>]*height="36"[^>]*viewBox="0 0 36 36"/)
  assert.match(icon, /<\/svg>\s*$/)
  assert.doesNotMatch(icon, /<script|<style|<image|<foreignObject|<text|\son[a-z]+\s*=/i)
})
