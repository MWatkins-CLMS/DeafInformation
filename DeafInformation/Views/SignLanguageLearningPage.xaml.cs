using DeafInformation.Models;

namespace DeafInformation.Views;

public partial class SignLanguageLearningPage : ContentPage
{
	public SignLanguageLearningPage()
	{
		InitializeComponent();
		InfoList.Setup("手話を学ぶ", "番組、講習、検定など、手話を学ぶ方法", LearningInfo.SignLanguage);
	}
}
