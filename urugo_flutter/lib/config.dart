/// Live connection settings.
///
/// Pass them at run time, or edit the defaults below:
/// flutter run --dart-define=API_BASE_URL=http://192.168.1.10:3000
///
/// The phone must reach the Next.js server. Supabase keys are optional here
/// because customer passwords, sessions, and app_records stay behind that server.
class AppConfig {
  static const apiBaseUrl = String.fromEnvironment(
    "API_BASE_URL",
    defaultValue: "http://10.0.2.2:3000",
  );
  static const supabaseUrl = String.fromEnvironment(
    "SUPABASE_URL",
    defaultValue: "https://gyimvrtqngilxndzmxcs.supabase.co",
  );
  static const supabaseAnonKey = String.fromEnvironment(
    "SUPABASE_ANON_KEY",
    defaultValue: "",
  );
}
