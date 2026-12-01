using DeafInformation.Models;

namespace DeafInformation.Views;

public partial class InterpreterDispatchPage : ContentPage
{
	public InterpreterDispatchPage()
	{
		InitializeComponent();
		InfoList.Setup("手話通訳者・要約筆記者の派遣", "病院や役所などで、通訳や文字での情報保障を受けるには", GovernmentInfo.InterpreterDispatch);
	}
}
