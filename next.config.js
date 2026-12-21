/** @type {import('next').NextConfig} */
// Static export: the build in out/ is packaged into the Android app by Capacitor.
const nextConfig = {
  output: "export",
  images: { unoptimized: true },
  trailingSlash: true,
}
module.exports = nextConfig
