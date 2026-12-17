/** @type {import('next').NextConfig} */
export default {
  output: 'standalone',
  poweredByHeader: false,
  outputFileTracingRoot: import.meta.dirname,
  outputFileTracingExcludes: { '/*': ['./data/**'] },
  turbopack: { root: import.meta.dirname },
}
