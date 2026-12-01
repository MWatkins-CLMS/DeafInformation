using DeafInformation.Models;

namespace DeafInformation.Views;

public partial class RightsAndLawsPage : ContentPage
{
	public RightsAndLawsPage()
	{
		InitializeComponent();
		InfoList.Setup("権利と法律", "差別の禁止、合理的配慮、手話と情報に関する法律", LearningInfo.RightsAndLaws);
	}
}
