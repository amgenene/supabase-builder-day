import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Protein Per Dollar — NYC Menu Scanner",
  description:
    "Snap any restaurant menu or food photo. Instant Vision AI ranks every dish by grams of protein per dollar, roasts the rip-offs, and recommends complementary group splits.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased selection:bg-emerald-100 selection:text-emerald-950">
        {children}
      </body>
    </html>
  );
}
