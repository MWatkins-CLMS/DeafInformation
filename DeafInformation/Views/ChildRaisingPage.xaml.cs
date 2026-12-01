namespace DeafInformation.Views;

/// <summary>子育て: buttons for child-raising topics. Each opens a page listing related information (see Models/ChildRaisingInfo.cs).</summary>
public partial class ChildRaisingPage : ContentPage
{
	public ChildRaisingPage()
	{
		InitializeComponent();
	}

	private async void OnHearingChildSupportClicked(object? sender, EventArgs e) =>
		await Shell.Current.GoToAsync(nameof(HearingChildSupportPage));

	private async void OnParentReviewsClicked(object? sender, EventArgs e) =>
		await Shell.Current.GoToAsync(nameof(ParentReviewsPage));

	private async void OnCommunicationClicked(object? sender, EventArgs e) =>
		await Shell.Current.GoToAsync(nameof(ChildCommunicationPage));

	private async void OnChildPlacesClicked(object? sender, EventArgs e) =>
		await Shell.Current.GoToAsync(nameof(ChildPlacesPage));
}
