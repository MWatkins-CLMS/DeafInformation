using DeafInformation.Models;

namespace DeafInformation.Views;

public partial class EntryPage : ContentPage
{
	public EntryPage()
	{
		InitializeComponent();
	}

    async void GoToHome(object sender, EventArgs e)
    {
        await Shell.Current.GoToAsync(nameof(HomePage));
    }

    async void GoToKnow(object sender, EventArgs e)
    {
        await Shell.Current.GoToAsync(nameof(KnowledgePage));
    }

    async void GoToChild(object sender, EventArgs e)
    {
        await Shell.Current.GoToAsync(nameof(ChildRaisingPage));
    }

    async void GoToGov(object sender, EventArgs e)
    {
        await Shell.Current.GoToAsync(nameof(GovernmentPage));
    }

    async void GoToCareer(object sender, EventArgs e)
    {
        await Shell.Current.GoToAsync(nameof(CareerPage));
    }

    async void GoToEvent(object sender, EventArgs e)
    {
        await Shell.Current.GoToAsync(nameof(EventPage));
    }

    async void GoToNews(object sender, EventArgs e)
    {
        await Shell.Current.GoToAsync(nameof(NewspaperPage));
    }

    async void GoToMap(object sender, EventArgs e)
    {
        await Shell.Current.GoToAsync(nameof(MapPage));
    }

    // やってみたい: opens the Event page showing only 体験 (hands-on) events. (The old Experience page was removed.)
    async void GoToTrial(object sender, EventArgs e)
    {
        await Shell.Current.GoToAsync($"{nameof(EventPage)}?category={EventCategories.Experience.Key}");
    }

    async void GoToTrouble(object sender, EventArgs e)
    {
        await Shell.Current.GoToAsync(nameof(TroublePage));
    }

    async void GoToMed(object sender, EventArgs e)
    {
        await Shell.Current.GoToAsync(nameof(MedicinePage));
    }
}