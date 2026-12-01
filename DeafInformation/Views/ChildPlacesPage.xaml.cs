using DeafInformation.Models;

namespace DeafInformation.Views;

public partial class ChildPlacesPage : ContentPage
{
	public ChildPlacesPage()
	{
		InitializeComponent();
		InfoList.Setup("保育園（ほいくえん）・病院・学校", "子どもが通う場所と、そこで受けられる支援", ChildRaisingInfo.ChildPlaces);
	}
}
