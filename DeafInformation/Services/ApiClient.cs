namespace DeafInformation.Services;

/// <summary>
/// Shared connection to the app's server (the Cloudflare Worker in /ratings-api), used for accounts, ratings and the forum.
/// Also holds this device's anonymous ID. Signed in, requests act as the account (Services/AccountService.cs).
/// </summary>
public static class ApiClient
{
	/// <summary>The live server on Cloudflare (Worker "deafinformation-api", database "deafinformation-db").</summary>
	private const string DeployedBaseUrl = "https://deafinformation-api.development-37b.workers.dev/";

	/// <summary>
	/// Set to true while working on the server, to use your own PC's copy (`npm run dev` in /ratings-api)
	/// instead of the live one, so tests don't put fake posts and ratings on the real server.
	/// </summary>
	private const bool UseLocalServer = false;

	/// <summary>The website, for pages the app shows from it (Views/CheckPage.cs).</summary>
	public const string WebsiteUrl = UseLocalServer ? "http://localhost:5188/" : "https://mwatkins-clms.github.io/DeafInformation/";

	// The Android emulator reaches this PC's localhost through 10.0.2.2.
	private static string LocalBaseUrl =>
		DeviceInfo.Platform == DevicePlatform.Android ? "http://10.0.2.2:8787/" : "http://localhost:8787/";

	private const string DeviceIdKey = "device-id";

	public static readonly HttpClient Http = new(new AccountService.SessionHandler())
	{
		BaseAddress = new Uri(UseLocalServer ? LocalBaseUrl : DeployedBaseUrl),
		Timeout = TimeSpan.FromSeconds(10),
	};

	/// <summary>This device's anonymous ID, created on first use and kept on the device.</summary>
	public static string DeviceId
	{
		get
		{
			var id = Preferences.Default.Get(DeviceIdKey, "");
			if (string.IsNullOrEmpty(id))
			{
				id = Guid.NewGuid().ToString();
				Preferences.Default.Set(DeviceIdKey, id);
			}
			return id;
		}
	}

	/// <summary>Forgets this device's anonymous ID, so the next request makes a new one (after signing out).</summary>
	internal static void ResetDeviceId() => Preferences.Default.Remove(DeviceIdKey);

	public static bool IsNetworkError(Exception ex) =>
		ex is HttpRequestException or TaskCanceledException or System.Text.Json.JsonException;
}
