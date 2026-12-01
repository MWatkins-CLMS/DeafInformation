using DeafInformation.Models;

namespace DeafInformation.Views;

public partial class DeafChildRaisingPage : ContentPage
{
	public DeafChildRaisingPage()
	{
		InitializeComponent();
		InfoList.Setup("きこえない・きこえにくい子の子育て", "早く気づいて、早く相談するために", LearningInfo.DeafChildRaising);
	}
}
