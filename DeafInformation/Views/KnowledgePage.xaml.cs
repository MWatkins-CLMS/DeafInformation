namespace DeafInformation.Views;

/// <summary>学び (titled 知りたい): learning topics. Each opens a page listing related information (see Models/LearningInfo.cs).</summary>
public partial class KnowledgePage : ContentPage
{
	public KnowledgePage()
	{
		InitializeComponent();
	}

	private async void OnSignLanguageClicked(object? sender, EventArgs e) =>
		await Shell.Current.GoToAsync(nameof(SignLanguageLearningPage));

	private async void OnDeafCultureClicked(object? sender, EventArgs e) =>
		await Shell.Current.GoToAsync(nameof(DeafCulturePage));

	private async void OnHearingLossClicked(object? sender, EventArgs e) =>
		await Shell.Current.GoToAsync(nameof(HearingLossPage));

	private async void OnRightsAndLawsClicked(object? sender, EventArgs e) =>
		await Shell.Current.GoToAsync(nameof(RightsAndLawsPage));

	// 子育て here teaches how to raise a deaf / hard-of-hearing child.
	private async void GoToChild(object? sender, EventArgs e) =>
		await Shell.Current.GoToAsync(nameof(DeafChildRaisingPage));
}
