import '@fontsource-variable/roboto-mono'
import './styles.css'

/**
 * Bootstrap: liga o MSW e só então avalia/monta a app (senão as primeiras requisições REST escapariam da
 * interceptação). Os chunks já chegam pré-baixados em paralelo via modulepreload (ver vite.config.ts).
 * O socket.io-client é importado sob demanda pelo RealtimeClient — portanto depois do MSW, que precisa
 * substituir o WebSocket antes de o engine.io capturar o construtor.
 */
async function bootstrap() {
  if (import.meta.env.VITE_ENABLE_MOCKS === 'true') {
    const { startMocks } = await import('./mocks/browser')
    await startMocks()
  }
  const { mountApp } = await import('./app/mount')
  mountApp(document.getElementById('root')!)
}

void bootstrap()
