import type { NextConfig } from "next";

import createNextIntlPlugin from 'next-intl/plugin';



const withNextIntl = createNextIntlPlugin('./i18n/request.ts');



const nextConfig: NextConfig = {

  // Self-contained server build for the Docker image (see Dockerfile).
  output: 'standalone',

  images: {

    remotePatterns: [

      {

        protocol: 'https',

        hostname: '**',

      },

    ],

  },

};



export default withNextIntl(nextConfig);

