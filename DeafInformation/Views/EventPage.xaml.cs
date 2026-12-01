using DeafInformation.Models;

namespace DeafInformation.Views;

/// <summary>
/// イベント. Can be opened already filtered to one category, e.g. "EventPage?category=experience"
/// (EntryPage's やってみたい button does this to show 体験 events).
/// </summary>
[QueryProperty(nameof(CategoryKey), "category")]
public partial class EventPage : ContentPage
{
	public EventPage()
	{
		InitializeComponent();
		EventList.Setup("Events", GetEvents(), EventCategories.All);
	}

	/// <summary>Category Key to filter to when the page opens (from the "category" query parameter).</summary>
	public string CategoryKey
	{
		set => EventList.SelectCategory(value);
	}

	protected override async void OnAppearing()
	{
		base.OnAppearing();
		await EventList.LoadRatingsAsync();
	}

	internal static List<EventInfo> GetEvents()
	{
		// SAMPLE DATA: replace with real events.
		// Id is what the shared ratings server stores ratings under. Start every event Id with "event-"
		// so it can't clash with other pages, keep it unique, and never change it once people have rated it.
		// Categories can list several kinds. HasInterpreter = true when a sign language interpreter (手話通訳) is provided.
		// Latitude/Longitude place the event on the map; leave them out if unknown.
		return new List<EventInfo>
		{
			new EventInfo{ Id = "event-sample-osaka-2027-01", Title = "サンプル手話交流会", Organizer = "サンプル聴覚障害者協会",
				Categories = [EventCategories.SignLanguage, EventCategories.SocialGathering],
				StartsAt = new DateTime(2027, 1, 16, 13, 0, 0), Venue = "サンプル会館", Prefecture = "大阪府", Address = "大阪市北区",
				Latitude = 34.7025, Longitude = 135.4959 },
			new EventInfo{ Id = "event-sample-hyogo-2027-02", Title = "サンプル デフスポーツ体験会", Organizer = "サンプル実行委員会",
				Categories = [EventCategories.SocialGathering, EventCategories.Experience], HasInterpreter = true,
				StartsAt = new DateTime(2027, 2, 6, 10, 0, 0), Venue = "サンプル体育館", Prefecture = "兵庫県", Address = "神戸市中央区",
				Latitude = 34.6901, Longitude = 135.1955 },
			new EventInfo{ Id = "event-sample-kyoto-2027-02", Title = "サンプル ろう文化講演会", Organizer = "サンプル文化センター",
				Categories = [EventCategories.SignLanguage, EventCategories.CulturalWorkshop], HasInterpreter = true,
				StartsAt = new DateTime(2027, 2, 20, 14, 0, 0), Venue = "サンプルホール", Prefecture = "京都府", Address = "京都市中京区",
				Latitude = 35.0116, Longitude = 135.7681 },
			new EventInfo{ Id = "event-sample-online-2027-03", Title = "サンプル オンライン講座", Organizer = "サンプル団体",
				Categories = [EventCategories.CulturalWorkshop],
				StartsAt = new DateTime(2027, 3, 3, 19, 30, 0), Venue = "オンライン", Prefecture = "全国" }
		};
	}
}
