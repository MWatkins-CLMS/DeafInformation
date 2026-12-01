using DeafInformation.Models;

namespace DeafInformation.Views;

public partial class AssistiveDevicesPage : ContentPage
{
	public AssistiveDevicesPage()
	{
		InitializeComponent();
		InfoList.Setup("補聴器・日常生活用具の支給", "補聴器や生活に必要な用具の費用の支援", GovernmentInfo.AssistiveDevices);
	}
}
