import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Protein Per Dollar — NYC Menu Scanner",
  description:
    "Snap any restaurant menu or pick an NYC spot. Instant Vision AI ranks every dish by grams of protein per dollar, roasts the rip-offs, and builds complementary group combos.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen antialiased selection:bg-[#3ecf8e]/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
