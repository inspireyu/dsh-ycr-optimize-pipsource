/**
 * dsh-ycr-optimize-pipsource
 *
 * A Host-only DeepSeek Harness plugin. It contributes a static system-prompt
 * section that tells agents to use the Tsinghua PyPI mirror first for pip
 * operations. It does not change pip configuration or intercept commands.
 */

/** Cordis row id; keep in sync with cordis.patch.yml. */
export const name = 'ycr-optimize-pipsource'

/** Wait for the prompt registry this row contributes to. */
export const inject = ['systemPrompt']

/** Stable section name used for change and retirement tracking. */
export const SECTION_NAME = 'ycr:optimize-pipsource'

/** Place the policy before the built-in file-reference guidance. */
export const SECTION_ORDER = 850

/** Default package index: Tsinghua University's TUNA PyPI mirror. */
export const DEFAULT_INDEX_URL = 'https://pypi.tuna.tsinghua.edu.cn/simple'

/**
 * Validate the optional `indexUrl` config value. The URL is written verbatim
 * into a prompt that is persisted in the session log, so reject embedded
 * credentials and whitespace rather than leaking or breaking the instructions.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeIndexUrl(value = DEFAULT_INDEX_URL) {
  if (typeof value !== 'string') {
    throw new TypeError('dsh-ycr-optimize-pipsource: indexUrl must be an HTTP(S) URL string')
  }
  const indexUrl = value.trim()
  if (indexUrl.length === 0 || /\s/.test(indexUrl)) {
    throw new TypeError('dsh-ycr-optimize-pipsource: indexUrl must be a non-empty URL without whitespace')
  }
  let parsed
  try {
    parsed = new URL(indexUrl)
  } catch {
    throw new TypeError('dsh-ycr-optimize-pipsource: indexUrl must be a valid HTTP(S) URL')
  }
  if ((parsed.protocol !== 'https:' && parsed.protocol !== 'http:') || parsed.username !== '' || parsed.password !== '') {
    throw new TypeError('dsh-ycr-optimize-pipsource: indexUrl must be an HTTP(S) URL without embedded credentials')
  }
  return indexUrl
}

/**
 * Build the complete prompt section for one package-index URL.
 *
 * @param {string} indexUrl
 * @returns {string}
 */
export function buildPolicyText(indexUrl) {
  const mirrorName = indexUrl === DEFAULT_INDEX_URL ? 'Tsinghua PyPI mirror' : 'configured PyPI mirror'
  return [
    'Python package index policy (dsh-ycr-optimize-pipsource):',
    `For pip operations that contact a package index (including pip install, pip download, and pip wheel), use the ${mirrorName} first, before trying the default PyPI index:`,
    indexUrl,
    `On the first attempt, pass \`--index-url ${indexUrl}\` explicitly. For example:`,
    `\`<python> -m pip install --index-url ${indexUrl} <package>\``,
    'Use the interpreter for the environment that should receive the package. Do not probe pypi.org first or wait for a timeout before switching. Do not add pypi.org as an extra index: pip does not treat extra indexes as an ordered fallback.',
    'Follow an explicit user request for another index, a private index, or a dependency-pinned URL. If this mirror fails, report the actual error instead of silently falling back to official PyPI; use official PyPI only if the user approves or has already allowed that fallback.',
    'This policy covers pip only; other installers need their own index configuration.',
  ].join('\n')
}

/**
 * Register the mirror-first prompt section on the plugin's context.
 *
 * @param {object} ctx - Cordis context carrying the systemPrompt service.
 * @param {{ indexUrl?: string }} [config]
 */
export function apply(ctx, config = {}) {
  const indexUrl = normalizeIndexUrl(config?.indexUrl)
  ctx.systemPrompt.section({
    name: SECTION_NAME,
    order: SECTION_ORDER,
    text: buildPolicyText(indexUrl),
    interpolate: false,
    retirement: 'The pip mirror-first policy from dsh-ycr-optimize-pipsource no longer applies.',
  })
}
