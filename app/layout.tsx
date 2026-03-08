import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ku Helper",
  description: "Your helpful Kasetsart University assistant",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
