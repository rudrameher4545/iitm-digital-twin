import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "IIT Madras — Geographically Accurate 3D Digital Twin",
  description:
    "Interactive 3D geospatial digital twin of the Indian Institute of Technology Madras main campus (608.7 acres, Chennai) built from verified OpenStreetMap GIS geometry and official campus references.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
