import type { Metadata, Viewport } from 'next'
import { ActivityProvider } from '@/components/activity'
import { Golos_Text } from 'next/font/google'
import './globals.css'

// Golos нарисован под кириллицу, а не дополнен ею: интерфейс здесь целиком русский.
const golos = Golos_Text({ variable: '--font-golos', subsets: ['latin', 'cyrillic'] })

export const metadata: Metadata = {
  title: 'anygym',
  description: 'Трекер тренировок для тех, кто ходит по разным залам',
  applicationName: 'anygym',
  // Приложение ставится на телефон иконкой: в зале лезть в адресную строку
  // браузера — лишние движения мокрыми руками.
  appleWebApp: { capable: true, title: 'anygym', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Экран не должен уезжать при тапе по числовому полю.
  maximumScale: 1,
  viewportFit: 'cover',
  // Те же значения, что --canvas в globals.css: статусбар сливается с экраном.
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#eff2f6' },
    { media: '(prefers-color-scheme: dark)', color: '#0f141b' },
  ],
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="ru" className={`${golos.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <ActivityProvider>{children}</ActivityProvider>
      </body>
    </html>
  )
}
