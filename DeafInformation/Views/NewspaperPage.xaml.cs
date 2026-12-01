using DeafInformation.Models;
using DeafInformation.Services;

namespace DeafInformation.Views;

/// <summary>
/// ニュース: official announcements (お知らせ) from the site admin. Read-only here; the admin posts with
/// `npm run news` in /ratings-api, which writes to the database using their Cloudflare login.
/// </summary>
public partial class NewspaperPage : ContentPage
{
	private readonly NewsService _news = new();

	public NewspaperPage()
	{
		InitializeComponent();
	}

	protected override async void OnAppearing()
	{
		base.OnAppearing();
		await LoadAsync();
	}

	private async Task LoadAsync()
	{
		var posts = await _news.GetAsync();
		if (posts is null)
		{
			StatusLabel.Text = "お知らせを読み込めませんでした。インターネット接続を確認してください。";
			StatusLabel.IsVisible = true;
		}
		else
		{
			StatusLabel.IsVisible = false;
			NewsList.ItemsSource = posts;
			EmptyNotice.IsVisible = posts.Count == 0;
		}
		Refresher.IsRefreshing = false;
	}

	private async void OnRefreshing(object? sender, EventArgs e) => await LoadAsync();

	// 続きを読む / 閉じる on a long post
	private void OnToggleTapped(object? sender, TappedEventArgs e)
	{
		if ((sender as BindableObject)?.BindingContext is Announcement post)
			post.Expanded = !post.Expanded;
	}
}
