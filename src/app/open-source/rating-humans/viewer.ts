import { get, post, ApiError } from '@/lib/api';

export async function ensureViewer() {
  try {
    await get('/me');
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    await post('/guest-identities', { display_name: 'Football fan' });
  }
}
