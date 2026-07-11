import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true
      }
    }
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      workbox: {
        // 백엔드에서 전달받는 PDF 도면 URL 패턴을 캐싱합니다.
        runtimeCaching: [
          {
            urlPattern: /\/api\/drawings\/pdf\/.*/i,
            handler: 'CacheFirst', // 오프라인 환경에서 캐시 먼저 확인
            options: {
              cacheName: 'dms-pdf-cache', // IndexedDB 백업을 활용하는 캐시 스토리지
              expiration: {
                maxEntries: 100, // 최대 100개 도면 저장
                maxAgeSeconds: 60 * 60 * 24 // 24시간 뒤 보안을 위해 자동 소멸 (당일 작업용)
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          }
        ]
      },
      manifest: {
        name: 'DMS PRO (도면관리시스템)',
        short_name: 'DMS',
        description: '현장 음영지역에서도 도면 확인이 가능한 PWA 앱',
        theme_color: '#1e293b',
        background_color: '#0f172a',
        display: 'standalone'
      }
    })
  ]
})
