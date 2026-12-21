#!/usr/bin/env node
// Gitee 不支持上传 Release 附件：publish-apk release-sync 会为 Gitee 目标生成
// Markdown 下载表格，写「源仓库 cnb.cool/xuxiaowei.io/discourse-app」，下载地址也
// 指向这个仓库。源仓库是私有的，外部打不开；同一批附件在公开的发布仓库
// （https://cnb.cool/xuxiaowei.io/discourse-app-release）里也有一份。
//
// 本脚本把 Gitee 发布说明里 release-sync 生成的下载表格块中的仓库地址改成公开的
// 发布仓库；只改 <!-- release-sync:assets:start --> … <!-- release-sync:assets:end -->
// 之间的内容，发布说明的其它部分原样保留。
//
// 用法：
//   GITEE_TOKEN=... node .cnb/gitee-release-links.mjs --tag v0.0.26
//   GITEE_TOKEN=... node .cnb/gitee-release-links.mjs --all
//
// 环境变量：
//   GITEE_TOKEN       Gitee 访问令牌，必填
//   GITEE_REPO        Gitee 仓库（owner/repo），默认 xuxiaowei-io/discourse-app-release
//   RELEASE_REPO_URL  公开的发布仓库地址，默认 https://cnb.cool/xuxiaowei.io/discourse-app-release
//   GITEE_API_BASE    Gitee API 地址，默认 https://gitee.com/api/v5
//
// 退出码：0 = 全部处理成功（含无需修改），1 = 有失败。

const ASSETS_START = '<!-- release-sync:assets:start -->'
const ASSETS_END = '<!-- release-sync:assets:end -->'

const DEFAULT_GITEE_REPO = 'xuxiaowei-io/discourse-app-release'
const DEFAULT_RELEASE_REPO_URL = 'https://cnb.cool/xuxiaowei.io/discourse-app-release'
const DEFAULT_GITEE_API_BASE = 'https://gitee.com/api/v5'

/** publish-apk 生成下载表格时标注的源仓库（私有） */
const SOURCE_SLUG = 'cnb.cool/xuxiaowei.io/discourse-app'

const REQUEST_TIMEOUT_MS = 60_000

function stripTrailingSlashes(value) {
  return String(value).replace(/\/+$/, '')
}

/**
 * 只改下载表格块里的仓库地址：
 *   - 表格下载地址 https://<源仓库>/-/releases/download/... → 发布仓库
 *   - 表格上方「（源仓库 <源仓库>）」→ 发布仓库（带 https://）
 * 没有下载表格（或本来就已经是发布仓库）时原样返回。
 */
export function rewriteGiteeReleaseBody(body, { releaseRepoUrl = DEFAULT_RELEASE_REPO_URL } = {}) {
  if (typeof body !== 'string' || body === '') {
    return body
  }
  const start = body.indexOf(ASSETS_START)
  const end = body.indexOf(ASSETS_END, start + ASSETS_START.length)
  if (start === -1 || end === -1) {
    return body
  }
  const releaseUrl = stripTrailingSlashes(releaseRepoUrl)
  const block = body.slice(start, end)
  const next = block
    .split(`https://${SOURCE_SLUG}/`)
    .join(`${releaseUrl}/`)
    .split(`源仓库 ${SOURCE_SLUG}`)
    .join(`源仓库 ${releaseUrl}`)
    // Gitee 会把紧跟在链接后面的「）」也当成链接的一部分，链接就打不开了；
    // 所以「源仓库 <链接>」与右括号之间留一个空格。
    .split(`源仓库 ${releaseUrl}）`)
    .join(`源仓库 ${releaseUrl} ）`)
  if (next === block) {
    return body
  }
  return body.slice(0, start) + next + body.slice(end)
}

function apiUrl({ apiBase, repo, token }, suffix, params = {}) {
  const url = new URL(`${stripTrailingSlashes(apiBase)}/repos/${repo}${suffix}`)
  url.searchParams.set('access_token', token)
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value))
    }
  }
  return url
}

async function request(config, suffix, { method = 'GET', params, body } = {}) {
  const url = apiUrl(config, suffix, params)
  const headers = { Accept: 'application/json' }
  const init = { method, headers, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    init.body = JSON.stringify(body)
  }
  const response = await fetch(url, init)
  const text = await response.text()
  let data
  if (text !== '') {
    try {
      data = JSON.parse(text)
    } catch {
      data = undefined
    }
  }
  if (!response.ok) {
    // 报错信息里不带 access_token（URL 里带着它）
    const detail = data && typeof data === 'object' && 'message' in data ? String(data.message) : text.slice(0, 300)
    throw new Error(`${method} ${suffix} 失败: HTTP ${response.status} ${detail}`)
  }
  return data
}

async function listAllReleases(config) {
  const releases = []
  for (let page = 1; page <= 100; page += 1) {
    const batch = await request(config, '/releases', { params: { page, per_page: 100 } })
    if (!Array.isArray(batch) || batch.length === 0) {
      break
    }
    releases.push(...batch)
    if (batch.length < 100) {
      break
    }
  }
  return releases
}

async function getReleaseByTag(config, tag) {
  return request(config, `/releases/tags/${encodeURIComponent(tag)}`)
}

async function updateRelease(config, release, body) {
  const current = await request(config, `/releases/${encodeURIComponent(String(release.id))}`)
  const payload = {
    tag_name: current.tag_name ?? release.tag_name,
    name: typeof current.name === 'string' ? current.name : (release.name ?? release.tag_name),
    body,
    prerelease: (current.prerelease ?? release.prerelease) === true,
  }
  return request(config, `/releases/${encodeURIComponent(String(release.id))}`, {
    method: 'PATCH',
    body: payload,
  })
}

function parseArgs(argv) {
  const args = { all: false, tag: undefined }
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index]
    if (item === '--all') {
      args.all = true
    } else if (item === '--tag') {
      args.tag = argv[++index]
      if (args.tag === undefined || args.tag === '') {
        throw new Error('--tag 缺少版本号')
      }
    } else {
      throw new Error(`未知参数: ${item}`)
    }
  }
  if (args.all === (args.tag !== undefined)) {
    throw new Error('请二选一：--tag <版本号> 或 --all')
  }
  return args
}

async function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv)
  const config = {
    apiBase: process.env.GITEE_API_BASE || DEFAULT_GITEE_API_BASE,
    repo: process.env.GITEE_REPO || DEFAULT_GITEE_REPO,
    token: process.env.GITEE_TOKEN || '',
  }
  if (config.token === '') {
    throw new Error('缺少 GITEE_TOKEN')
  }
  const releaseRepoUrl = process.env.RELEASE_REPO_URL || DEFAULT_RELEASE_REPO_URL

  const releases = args.all
    ? await listAllReleases(config)
    : [await getReleaseByTag(config, args.tag)]

  let changed = 0
  let skipped = 0
  let failed = 0
  for (const release of releases) {
    const tag = release?.tag_name ?? '(未知 tag)'
    const body = typeof release?.body === 'string' ? release.body : ''
    const next = rewriteGiteeReleaseBody(body, { releaseRepoUrl })
    if (next === body) {
      skipped += 1
      console.log(`跳过 ${tag}：无需修改`)
      continue
    }
    try {
      await updateRelease(config, release, next)
      changed += 1
      console.log(`已更新 ${tag}：下载仓库 → ${releaseRepoUrl}`)
    } catch (error) {
      failed += 1
      console.error(`更新 ${tag} 失败: ${error.message}`)
    }
  }
  console.log(`完成：共 ${releases.length} 个发布，更新 ${changed} 个，跳过 ${skipped} 个，失败 ${failed} 个`)
  if (failed > 0) {
    process.exitCode = 1
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(`错误: ${error.message}`)
    process.exitCode = 1
  })
}
