const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export function getSupabaseConfig() {
  if (supabaseUrl && supabasePublishableKey) {
    return {
      url: supabaseUrl,
      publishableKey: supabasePublishableKey,
    };
  }

  const missingVariables = [
    !supabaseUrl ? "NEXT_PUBLIC_SUPABASE_URL" : undefined,
    !supabasePublishableKey ? "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" : undefined,
  ].filter((variable): variable is string => Boolean(variable));

  throw new Error(
    `Missing required Supabase environment variables: ${missingVariables.join(", ")}`,
  );
}
