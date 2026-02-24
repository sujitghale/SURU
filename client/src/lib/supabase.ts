/**
 * Supabase Client Configuration
 * 
 * Creates a Supabase client for frontend authentication
 */

import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "https://idvuadzakblmgsipiwnw.supabase.co";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlkdnVhZHpha2JsbWdzaXBpd253Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjYyNDc4MTMsImV4cCI6MjA4MTgyMzgxM30.ll_U-TropYagEVMSxwJOEanD15T44jVc2qL_mfr7Yok";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

