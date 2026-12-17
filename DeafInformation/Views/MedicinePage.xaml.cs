using DeafInformation.Models;
using DeafInformation.Services;

namespace DeafInformation.Views;

public partial class MedicinePage : ContentPage
{
	private readonly RatingService _ratings = new();
	private readonly List<Medicine> _medicines;

	public MedicinePage()
	{
		InitializeComponent();

		_medicines = GetMedicines();
		MedicineLists.ItemsSource = _medicines;
	}

	private static List<Medicine> GetMedicines()
	{
		// Id is what the shared ratings server stores ratings under: keep each one unique and never change it.
		return new List<Medicine>
		{
			new Medicine{ Id = "lala-dental", DoctorName = "石川", StoreName = "ララ歯院", Location = "〒532-0002 大阪府大阪市淀川区東三国", Reviews = "5" },
			new Medicine{ Id = "taniguchi-naika", DoctorName = "谷口", StoreName = "谷口内科クリニック", Location = "666-0035 兵庫県川西市", Reviews = "5" }

		};
	}

	protected override async void OnAppearing()
	{
		base.OnAppearing();
		var ok = await _ratings.LoadIntoAsync(_medicines);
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
