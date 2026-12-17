using DeafInformation.Models;
using DeafInformation.Services;

namespace DeafInformation.Views;

public partial class SchoolPage : ContentPage
{
	private readonly RatingService _ratings = new();
	private readonly List<School> _schools;

	public SchoolPage()
	{
		InitializeComponent();

		_schools = GetSchools();
		SchoolLists.ItemsSource = _schools;
	}

	private static List<School> GetSchools()
	{
		// SAMPLE DATA: replace with real schools.
		// Id is what the shared ratings server stores ratings under. Start every school Id with "school-"
		// so it can't clash with a clinic, keep it unique, and never change it once students have rated it.
		return new List<School>
		{
			new School{ Id = "school-sample-osaka", SchoolName = "サンプル聴覚支援学校", Teachers = "山田 先生", Prefecture = "大阪府", Address = "大阪市" },
			new School{ Id = "school-sample-hyogo", SchoolName = "サンプル中学校", Teachers = "佐藤 先生・鈴木 先生", Prefecture = "兵庫県" }
		};
	}

	protected override async void OnAppearing()
	{
		base.OnAppearing();
		var ok = await _ratings.LoadIntoAsync(_schools);
		ShowStatus(ok ? null : "評価を読み込めませんでした。インターネット接続を確認してください。");
	}

	// Called when one of the five stars is tapped. The star's number (1-5) arrives as the CommandParameter.
	// Rating needs an account, so signed-out people are offered the login page instead.
	private async void OnStarTapped(object? sender, TappedEventArgs e)
	{
		if (sender is not BindableObject { BindingContext: RatedItem item })
			return;
		if (!int.TryParse(e.Parameter?.ToString(), out var star))
			return;

		if (!await LoginPrompt.EnsureSignedInAsync())
			return;

		ShowStatus(await _ratings.TapStarAsync(item, star));
	}

	private void ShowStatus(string? message)
	{
		StatusLabel.Text = message;
		StatusLabel.IsVisible = message is not null;
	}
}
