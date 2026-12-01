using DeafInformation.Models;

namespace DeafInformation.Views;

public partial class HearingLossPage : ContentPage
{
	public HearingLossPage()
	{
		InitializeComponent();
		InfoList.Setup("きこえ・難聴について", "きこえのしくみ、難聴の種類、検査や治療", LearningInfo.HearingLoss);
	}
}
