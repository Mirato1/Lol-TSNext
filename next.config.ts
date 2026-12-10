import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
	images: {
		remotePatterns: [{ protocol: 'https', hostname: 'ddragon.leagueoflegends.com', pathname: '/cdn/**' }],
	},
	async redirects() {
		return [
			{ source: '/profile', destination: '/summoner/las/Mirato-LOGI', permanent: false },
			{ source: '/mains', destination: '/', permanent: false },
			{ source: '/builds', destination: '/', permanent: false },
		];
	},
};

export default nextConfig;
