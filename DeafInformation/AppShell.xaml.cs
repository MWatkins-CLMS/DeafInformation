using DeafInformation.Views;

namespace DeafInformation
{
    public partial class AppShell : Shell
    {
        public AppShell()
        {
            InitializeComponent();

            Routing.RegisterRoute(nameof(Views.AboutPage), typeof(Views.AboutPage));
            Routing.RegisterRoute(nameof(Views.CareerPage), typeof(Views.CareerPage));
            Routing.RegisterRoute(nameof(Views.ChildRaisingPage), typeof(Views.ChildRaisingPage));
            Routing.RegisterRoute(nameof(Views.EntryPage), typeof(Views.EntryPage));
            Routing.RegisterRoute(nameof(Views.EventPage), typeof(Views.EventPage));
            Routing.RegisterRoute(nameof(Views.ExperiencePage), typeof(Views.ExperiencePage));
            Routing.RegisterRoute(nameof(Views.GovernmentPage), typeof(Views.GovernmentPage));
            Routing.RegisterRoute(nameof(Views.HomePage), typeof(Views.HomePage));
            Routing.RegisterRoute(nameof(Views.KnowledgePage), typeof(Views.KnowledgePage));
            Routing.RegisterRoute(nameof(Views.MapPage), typeof(Views.MapPage));
            Routing.RegisterRoute(nameof(Views.NewspaperPage), typeof(Views.NewspaperPage));
            Routing.RegisterRoute(nameof(Views.TroublePage), typeof(Views.TroublePage));
            Routing.RegisterRoute(nameof(Views.MedicinePage), typeof(Views.MedicinePage));
            Routing.RegisterRoute(nameof(Views.WelfarePage), typeof(Views.WelfarePage));
        }

        async void GoToAbout(object sender, EventArgs e)
        {
            await Shell.Current.GoToAsync(nameof(AboutPage));
        }

        async void GoToEntry(object sender, EventArgs e)
        {
            if (CurrentPage is EntryPage)
            {
               //nothing going on here//
            }
            else { await Shell.Current.GoToAsync(nameof(EntryPage)); }
            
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

        async void GoToTrial(object sender, EventArgs e)
        {
            await Shell.Current.GoToAsync(nameof(ExperiencePage));
        }

        async void GoToTrouble(object sender, EventArgs e)
        {
            await Shell.Current.GoToAsync(nameof(TroublePage));
        }

        async void GoToMed(object sender, EventArgs e)
        {
            await Shell.Current.GoToAsync(nameof(MedicinePage));
        }
        async void GoToWelfare(object sender, EventArgs e)
        {
            await Shell.Current.GoToAsync(nameof(WelfarePage));
        }
    }
}
