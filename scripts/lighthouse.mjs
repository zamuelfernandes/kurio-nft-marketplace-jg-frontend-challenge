/**
 * Lighthouse no build otimizado (vite preview), páginas Início e Detalhe, perfis mobile e desktop.
 * 3 medições por combinação → mediana do score de Performance (o Lighthouse varia entre execuções).
 * Relatórios HTML/JSON em lighthouse/; resumo em lighthouse/summary.md.
 *
 * Uso: pnpm build && pnpm lhci   (o script sobe o preview sozinho na porta 4174)
 */
import { spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import * as chromeLauncher from 'chrome-launcher'
import lighthouse from 'lighthouse'
import desktopConfig from 'lighthouse/core/config/desktop-config.js'

const PORT = 4174
const BASE = `http://localhost:${PORT}`
const PAGES = { inicio: '/', detalhe: '/nfts/emerald-ape-042' }
const RUNS = 3
const OUT = new URL('../lighthouse/', import.meta.url)

// detached: grupo de processos próprio, para encerrar pnpm E o vite filho no final
const preview = spawn('pnpm', ['exec', 'vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true })
const waitFor = async (url) => { for (let i = 0; i < 60; i++) { try { if ((await fetch(url)).ok) return } catch {} await new Promise((r) => setTimeout(r, 500)) } throw new Error('preview não subiu') }

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]
try {
  await waitFor(BASE)
  await mkdir(OUT, { recursive: true })
  const chrome = await chromeLauncher.launch({ chromeFlags: ['--headless=new', '--no-sandbox'] })
  const rows = []
  for (const [name, path] of Object.entries(PAGES)) {
    for (const formFactor of ['mobile', 'desktop']) {
      const runs = []
      for (let i = 0; i < RUNS; i++) {
        const result = await lighthouse(`${BASE}${path}?scenario=none`, { port: chrome.port, output: ['html', 'json'], logLevel: 'error' }, formFactor === 'desktop' ? desktopConfig : undefined)
        runs.push(result)
      }
      const perf = runs.map((r) => Math.round(r.lhr.categories.performance.score * 100))
      const pick = runs.find((r) => Math.round(r.lhr.categories.performance.score * 100) === median(perf)) // relatório da mediana
      const [html, json] = pick.report
      await writeFile(new URL(`${name}-${formFactor}.html`, OUT), html)
      await writeFile(new URL(`${name}-${formFactor}.json`, OUT), json)
      const { categories: c, audits: a } = pick.lhr
      rows.push({
        page: name, formFactor, runs: perf.join(' / '),
        performance: median(perf), accessibility: Math.round(c.accessibility.score * 100), bestPractices: Math.round(c["best-practices"].score * 100), seo: Math.round(c.seo.score * 100),
        lcp: a['largest-contentful-paint'].displayValue, cls: a['cumulative-layout-shift'].displayValue, tbt: a['total-blocking-time'].displayValue,
      })
      console.log(rows.at(-1))
    }
  }
  await chrome.kill()
  const env = `Lighthouse ${(await import('lighthouse/package.json', { with: { type: 'json' } })).default.version} · Node ${process.version} · ${new Date().toISOString()}`
  const md = [
    '# Lighthouse — build de produção (vite preview, mocks ligados)', '', env, '',
    '| Página | Perfil | Perf (3 execuções) | Perf (mediana) | A11y | Best Practices | SEO | LCP | CLS | TBT |',
    '|---|---|---|---|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.page} | ${r.formFactor} | ${r.runs} | **${r.performance}** | ${r.accessibility} | ${r.bestPractices} | ${r.seo} | ${r.lcp} | ${r.cls} | ${r.tbt} |`),
  ].join('\n')
  await writeFile(new URL('summary.md', OUT), md + '\n')
  console.log(md)
} finally {
  process.kill(-preview.pid)
}
