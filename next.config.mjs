/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,
  async redirects() {
    return [
      {
        source: '/sign-in',
        destination: '/login',
        permanent: false,
      },
      {
        source: '/sign-in/:path*',
        destination: '/login',
        permanent: false,
      },
    ]
  },
}

export default nextConfig
