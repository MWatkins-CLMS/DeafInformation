using DeafInformation.Models;

namespace DeafInformation.Views;

/// <summary>地図で探す: every event from the イベント and 仕事 pages together on one map (opened by 探している).</summary>
public partial class MapPage : ContentPage
{
	public MapPage()
	{
		InitializeComponent();
		var events = EventPage.GetEvents().Concat(CareerPage.GetCareerEvents()).ToList();
		EventList.Setup("Events & Career", events, [.. EventCategories.All, .. CareerEventCategories.All]);
	}

	protected override async void OnAppearing()
	{
		base.OnAppearing();
		await EventList.LoadRatingsAsync();
	}
}
