import type { Metadata } from "next";
import "./globals.css";
import { LanguageProvider } from "@/components/language-provider";
import ServiceWorkerRegister from "@/components/service-worker-register";

export const metadata: Metadata = {
  title: "Restaurant Enterprise RMS",
  description: "Enterprise restaurant operations management platform."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>
        <script src="/christmas-theme/christmas-theme.js" defer /><LanguageProvider><ServiceWorkerRegister />{children}</LanguageProvider></body></html>;
}
