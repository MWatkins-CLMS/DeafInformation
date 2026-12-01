namespace DeafInformation.Views;

/// <summary>政府: buttons for government topics. Each opens a page listing related programs (see Models/GovernmentInfo.cs).</summary>
public partial class GovernmentPage : ContentPage
{
	public GovernmentPage()
	{
		InitializeComponent();
	}

	private async void OnWelfareClicked(object? sender, EventArgs e) =>
		await Shell.Current.GoToAsync(nameof(WelfarePage));

	private async void OnInterpreterDispatchClicked(object? sender, EventArgs e) =>
		await Shell.Current.GoToAsync(nameof(InterpreterDispatchPage));

	private async void OnDisabilityCertificateClicked(object? sender, EventArgs e) =>
		await Shell.Current.GoToAsync(nameof(DisabilityCertificatePage));

	private async void OnProceduresClicked(object? sender, EventArgs e) =>
		await Shell.Current.GoToAsync(nameof(ProceduresPage));

	private async void OnAssistiveDevicesClicked(object? sender, EventArgs e) =>
		await Shell.Current.GoToAsync(nameof(AssistiveDevicesPage));

	private async void OnDisabilityPensionClicked(object? sender, EventArgs e) =>
		await Shell.Current.GoToAsync(nameof(DisabilityPensionPage));
}
