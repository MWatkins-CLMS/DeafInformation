using DeafInformation.Models;

namespace DeafInformation.Views;

public partial class ProceduresPage : ContentPage
{
	public ProceduresPage()
	{
		InitializeComponent();
		InfoList.Setup("各種手続き", "手続きの窓口と、オンラインでできる申請", GovernmentInfo.Procedures);
	}
}
