import type React from "react"
import type { Metadata } from "next"
import { Manrope } from "next/font/google"
import { Toaster } from "@/components/ui/sonner"
import "./globals.css"

const manrope = Manrope({
  subsets: ["latin", "cyrillic"],
  display: "swap",
  variable: "--font-figtree",
})

export const metadata: Metadata = {
  title: "A2SP · Лиды и сделки",
  description: "CRM рабочего пространства архитектурно-строительной компании A2SP",
  generator: "A2SP CRM",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="ru" className={`${manrope.variable} antialiased`}>
      <body className="font-sans">
        {children}
        <Toaster theme="light" position="top-center" />
      </body>
    </html>
  )
}
