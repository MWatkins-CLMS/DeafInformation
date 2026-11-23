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
        }
    }
}
