using DeafInformation.Models;

namespace DeafInformation.Views;

public partial class WelfarePage : ContentPage
{
	public WelfarePage()
	{
		InitializeComponent();
		InfoList.Setup("福祉サービス", "暮らしを支える福祉サービスと、相談できるところ", GovernmentInfo.Welfare);
	}
}
