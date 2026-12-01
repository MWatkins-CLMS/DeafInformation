using DeafInformation.Models;

namespace DeafInformation.Views;

public partial class ParentReviewsPage : ContentPage
{
	public ParentReviewsPage()
	{
		InitializeComponent();
		InfoList.Setup("個人の口コミ・Deaf-Friendliness", "ほかの家族の体験を聞ける場所や、情報の集めかた", ChildRaisingInfo.ParentReviews);
	}
}
