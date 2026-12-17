using DeafInformation.Services;

namespace DeafInformation.Views;

/// <summary>
/// The bot check at sign-up (Cloudflare Turnstile, ratings-api/src/signup-guard.ts). It only works on a web page, so this
/// shows docs/app-check.html from the website, which answers by going to "manolink-check:&lt;token&gt;".
/// </summary>
public partial class CheckPage : ContentPage
{
	private const string Answer = "manolink-check:";

	private readonly TaskCompletionSource<string?> _done = new();

	private CheckPage(string key)
	{
		Title = "確認";
		var theme = Application.Current?.RequestedTheme == AppTheme.Dark ? "dark" : "light";
		var web = new WebView { Source = $"{ApiClient.WebsiteUrl}app-check.html?key={Uri.EscapeDataString(key)}&theme={theme}" };
		web.Navigating += (_, e) =>
		{
			if (!e.Url.StartsWith(Answer, StringComparison.OrdinalIgnoreCase))
				return;
			e.Cancel = true;
			_done.TrySetResult(Uri.UnescapeDataString(e.Url[Answer.Length..]));
		};
		var cancel = new Button { Text = "やめる", Margin = 16 };
		cancel.Clicked += (_, _) => _done.TrySetResult(null);

		var grid = new Grid { RowDefinitions = [new(GridLength.Star), new(GridLength.Auto)] };
		grid.Add(web);
		grid.Add(cancel, 0, 1);
		Content = grid;
	}

	/// <summary>The token for the server, or null when the user gave up.</summary>
	public static async Task<string?> RunAsync(INavigation navigation, string key)
	{
		var page = new CheckPage(key);
		await navigation.PushModalAsync(page);
		var token = await page._done.Task;
		if (navigation.ModalStack.Contains(page))
			await navigation.PopModalAsync();
		return token;
	}

	protected override void OnDisappearing()
	{
		base.OnDisappearing();
		_done.TrySetResult(null); // closed with the back button
	}
}
