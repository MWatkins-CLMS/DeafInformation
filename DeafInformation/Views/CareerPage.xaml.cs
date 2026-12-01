using DeafInformation.Models;

namespace DeafInformation.Views;

public partial class CareerPage : ContentPage
{
	public CareerPage()
	{
		InitializeComponent();
		EventList.Setup("Career Events", GetCareerEvents(), CareerEventCategories.All);
	}

	protected override async void OnAppearing()
	{
		base.OnAppearing();
		await EventList.LoadRatingsAsync();
	}

	internal static List<EventInfo> GetCareerEvents()
	{
		// SAMPLE DATA: replace with real job fairs, company events and seminars.
		// Id is what the shared ratings server stores ratings under. Start every Id here with "career-"
		// so it can't clash with other pages, keep it unique, and never change it once people have rated it.
		// Organizer is the company or organisation running it. Categories can list several kinds.
		// HasInterpreter = true when a sign language interpreter (手話通訳) is provided.
		// Latitude/Longitude place the event on the map; leave them out if unknown (e.g. online events).
		return new List<EventInfo>
		{
			new EventInfo{ Id = "career-sample-osaka-2027-01", Title = "サンプル 障害者合同就職面接会", Organizer = "サンプル労働局",
				Categories = [CareerEventCategories.JobFair], HasInterpreter = true,
				StartsAt = new DateTime(2027, 1, 22, 13, 0, 0), Venue = "サンプル展示場", Prefecture = "大阪府", Address = "大阪市住之江区",
				Latitude = 34.6380, Longitude = 135.4210 },
			new EventInfo{ Id = "career-sample-osaka-2027-02", Title = "サンプル株式会社 職場見学会", Organizer = "サンプル株式会社",
				Categories = [CareerEventCategories.CompanyVisit], HasInterpreter = true,
				StartsAt = new DateTime(2027, 2, 3, 10, 0, 0), Venue = "サンプル株式会社 本社", Prefecture = "大阪府", Address = "大阪市中央区",
				Latitude = 34.6810, Longitude = 135.5100 },
			new EventInfo{ Id = "career-sample-hyogo-2027-02", Title = "サンプル ITスキルアップ講座", Organizer = "サンプル職業訓練センター",
				Categories = [CareerEventCategories.SkillTraining],
				StartsAt = new DateTime(2027, 2, 13, 9, 30, 0), Venue = "サンプル研修室", Prefecture = "兵庫県", Address = "神戸市中央区",
				Latitude = 34.6950, Longitude = 135.1900 },
			new EventInfo{ Id = "career-sample-kyoto-2027-03", Title = "サンプル ろう者のキャリア交流会", Organizer = "サンプル就労支援ネットワーク",
				Categories = [CareerEventCategories.Networking, CareerEventCategories.SkillTraining],
				StartsAt = new DateTime(2027, 3, 6, 14, 0, 0), Venue = "サンプル交流センター", Prefecture = "京都府", Address = "京都市下京区",
				Latitude = 34.9858, Longitude = 135.7588 },
			new EventInfo{ Id = "career-sample-online-2027-03", Title = "サンプル オンライン企業説明会", Organizer = "サンプル株式会社",
				Categories = [CareerEventCategories.CompanyVisit, CareerEventCategories.JobFair], HasInterpreter = true,
				StartsAt = new DateTime(2027, 3, 17, 18, 0, 0), Venue = "オンライン", Prefecture = "全国" }
		};
	}
}
