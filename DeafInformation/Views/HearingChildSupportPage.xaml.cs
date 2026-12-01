using DeafInformation.Models;

namespace DeafInformation.Views;

public partial class HearingChildSupportPage : ContentPage
{
	public HearingChildSupportPage()
	{
		InitializeComponent();
		InfoList.Setup("難聴者子供の子育てサポート", "きこえに不安のある子どもと家族を支える検査やサービス", ChildRaisingInfo.HearingChildSupport);
	}
}
