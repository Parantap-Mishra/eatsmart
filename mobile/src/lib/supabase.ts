/**
 * The app's Supabase client. Uses the PUBLISHABLE key: it can only read the
 * public menu tables (row level security). Never put the secret key in the app.
 */
import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabaseConfigError =
  !url || !key ? 'Missing EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in mobile/.env' : null;

// No sign-in yet, so no session to store.
export const supabase = createClient(url ?? 'http://missing.invalid', key ?? 'missing', {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
