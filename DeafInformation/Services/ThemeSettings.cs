namespace DeafInformation.Services;

/// <summary>
/// The user's light/dark choice from the toggle at the top right of every page (added in AppShell).
/// Until the user taps it, the app follows the device setting. The choice is remembered on the device.
/// </summary>
public static class ThemeSettings
{
	private const string Key = "app-theme"; // "light", "dark", or missing = follow the device

	/// <summary>Applies the saved choice (call once at startup).</summary>
	public static void ApplySaved(Application app)
	{
		app.UserAppTheme = Preferences.Default.Get(Key, "") switch
		{
			"light" => AppTheme.Light,
			"dark" => AppTheme.Dark,
			_ => AppTheme.Unspecified, // follow the device
		};
	}

	/// <summary>The theme currently on screen.</summary>
	public static bool IsDark => Application.Current?.RequestedTheme == AppTheme.Dark;

	/// <summary>Switches to the other theme and remembers it.</summary>
	public static void Toggle()
	{
		if (Application.Current is not { } app)
			return;
		var dark = !IsDark;
		app.UserAppTheme = dark ? AppTheme.Dark : AppTheme.Light;
		Preferences.Default.Set(Key, dark ? "dark" : "light");
	}
}
