using DeafInformation.Models;

namespace DeafInformation.Views;

public partial class ChildCommunicationPage : ContentPage
{
	public ChildCommunicationPage()
	{
		InitializeComponent();
		InfoList.Setup("コミュニケーションに関する意見", "手話、音声、補聴器・人工内耳など、子どもとのコミュニケーション", ChildRaisingInfo.Communication);
	}
}
