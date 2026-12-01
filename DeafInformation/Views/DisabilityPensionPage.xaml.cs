using DeafInformation.Models;

namespace DeafInformation.Views;

public partial class DisabilityPensionPage : ContentPage
{
	public DisabilityPensionPage()
	{
		InitializeComponent();
		InfoList.Setup("障害年金・手当", "受け取れる年金と手当", GovernmentInfo.DisabilityPension);
	}
}
