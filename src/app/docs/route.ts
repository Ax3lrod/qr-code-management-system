import { ApiReference } from '@scalar/nextjs-api-reference';

export const GET = ApiReference({
  spec: {
    url: '/openapi.json',
  },
  theme: 'deepSpace', // Looks great in modern dark mode apps
  layout: 'modern',
  hideDownloadButton: false,
});
