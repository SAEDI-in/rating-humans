const api = process.env.API_ORIGIN || 'http://localhost:8000';
export default {
  async redirects() {
    return [{ source: '/', destination: '/open-source/rating-humans', permanent: false }];
  },
  async rewrites() {
    return [{ source: '/api/v1/:path*', destination: api + '/api/v1/:path*' }];
  }
};
