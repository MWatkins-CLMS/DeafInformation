using DeafInformation.Models;

namespace DeafInformation.Views.Controls;

/// <summary>
/// A list of information entries (name, summary, source, and a 詳しく見る link that opens in the browser).
/// Used by the Government topic pages; call Setup() from the page's constructor.
/// </summary>
public partial class InfoLinkListView : ContentView
{
	public InfoLinkListView()
	{
		InitializeComponent();
	}

	public void Setup(string heading, string description, IReadOnlyList<InfoLink> entries)
	{
		HeadingLabel.Text = heading;
		DescriptionLabel.Text = description;
		EntryList.ItemsSource = entries;
	}

	private async void OnOpenLinkClicked(object? sender, EventArgs e)
	{
		if ((sender as BindableObject)?.BindingContext is not InfoLink entry)
			return;
		if (!Uri.TryCreate(entry.Url, UriKind.Absolute, out var uri))
			return;

		try
		{
			await Browser.Default.OpenAsync(uri, BrowserLaunchMode.SystemPreferred);
		}
		catch (Exception)
		{
			if (Window?.Page is Page page)
				await page.DisplayAlertAsync("ページを開けませんでした", entry.Url, "OK");
		}
	}
}
