using DeafInformation.Models;

namespace DeafInformation.Views;

public partial class DeafCulturePage : ContentPage
{
	public DeafCulturePage()
	{
		InitializeComponent();
		InfoList.Setup("ろう文化・歴史", "ろう者のことば・文化と、その歩み", LearningInfo.DeafCulture);
	}
}
