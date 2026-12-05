import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

/**
 * O bootstrap (src/main.tsx) carrega MSW e app por import() dinâmico, em sequência (o MSW precisa estar ativo antes).
 * Este plugin injeta <link rel="modulepreload"> desses chunks no index.html: o navegador BAIXA tudo em paralelo
 * logo no início, e a ordem de EXECUÇÃO continua garantida pelo bootstrap.
 */
function preloadBootstrapChunks(entries: string[]): Plugin {
  return {
    name: 'preload-bootstrap-chunks',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const bundle = ctx.bundle ?? {}
        const files = new Set<string>()
        const visit = (fileName: string) => {
          const chunk = bundle[fileName]
          if (!chunk || chunk.type !== 'chunk' || files.has(fileName)) return
          files.add(fileName)
          chunk.imports.forEach(visit)
        }
        for (const chunk of Object.values(bundle)) {
          if (chunk.type === 'chunk' && entries.some((e) => chunk.facadeModuleId?.endsWith(e))) visit(chunk.fileName)
        }
        return [...files].map((f) => ({ tag: 'link', attrs: { rel: 'modulepreload', href: `/${f}` }, injectTo: 'head' as const }))
      },
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [
    // Gera src/routeTree.gen.ts a partir de src/routes (rotas tipadas) e faz code-splitting por rota
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    preloadBootstrapChunks(['src/app/mount.tsx', ...(mode !== 'test' ? ['src/mocks/browser.ts'] : [])]),
  ],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
}))
