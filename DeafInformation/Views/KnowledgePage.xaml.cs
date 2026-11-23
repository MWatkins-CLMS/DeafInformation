namespace DeafInformation.Views;

public partial class KnowledgePage : ContentPage
{
	public KnowledgePage()
	{
		InitializeComponent();
	}
    async void GoToGov(object sender, EventArgs e)
    {
        await Shell.Current.GoToAsync(nameof(GovernmentPage));
    }

    async void GoToChild(object sender, EventArgs e)
    {
        await Shell.Current.GoToAsync(nameof(ChildRaisingPage));
    }

    async void GoToMed(object sender, EventArgs e)
    {
        await Shell.Current.GoToAsync(nameof(MedicinePage));
    }

    //*Placeholder* this is supposed to go to child education 
    async void GoToTrial(object sender, EventArgs e)
    {
        await Shell.Current.GoToAsync(nameof(ExperiencePage));
    }
}