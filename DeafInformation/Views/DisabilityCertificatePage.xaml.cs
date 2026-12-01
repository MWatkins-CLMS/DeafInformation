using DeafInformation.Models;

namespace DeafInformation.Views;

public partial class DisabilityCertificatePage : ContentPage
{
	public DisabilityCertificatePage()
	{
		InitializeComponent();
		InfoList.Setup("障害者手帳・資格（しかく）", "身体障害者手帳の申請と、手帳で受けられる支援", GovernmentInfo.DisabilityCertificate);
	}
}
