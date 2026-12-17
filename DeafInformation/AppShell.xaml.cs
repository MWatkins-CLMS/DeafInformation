using DeafInformation.Services;
using DeafInformation.Views;

namespace DeafInformation
{
    public partial class AppShell : Shell
    {
        public AppShell()
        {
            InitializeComponent();

            // AboutPage is NOT registered here: it's a root ShellContent (the ManoLink tab, Route="AboutPage" in AppShell.xaml).
            Routing.RegisterRoute(nameof(Views.CareerPage), typeof(Views.CareerPage));
            Routing.RegisterRoute(nameof(Views.ChildRaisingPage), typeof(Views.ChildRaisingPage));
            // EntryPage is NOT registered here: it's the root ShellContent (Route="EntryPage" in AppShell.xaml).
            // Registering it too would let it be pushed as a duplicate page on top of the stack.
            Routing.RegisterRoute(nameof(Views.EventPage), typeof(Views.EventPage));
            Routing.RegisterRoute(nameof(Views.GovernmentPage), typeof(Views.GovernmentPage));
            Routing.RegisterRoute(nameof(Views.KnowledgePage), typeof(Views.KnowledgePage));
            Routing.RegisterRoute(nameof(Views.MapPage), typeof(Views.MapPage));
            Routing.RegisterRoute(nameof(Views.NewspaperPage), typeof(Views.NewspaperPage));
            Routing.RegisterRoute(nameof(Views.TroublePage), typeof(Views.TroublePage));
            Routing.RegisterRoute(nameof(Views.MedicinePage), typeof(Views.MedicinePage));
            Routing.RegisterRoute(nameof(Views.WelfarePage), typeof(Views.WelfarePage));
            Routing.RegisterRoute(nameof(Views.SchoolPage), typeof(Views.SchoolPage));
            Routing.RegisterRoute(nameof(Views.QuestionPage), typeof(Views.QuestionPage));
            Routing.RegisterRoute(nameof(Views.AskQuestionPage), typeof(Views.AskQuestionPage));
            Routing.RegisterRoute(nameof(Views.AccountPage), typeof(Views.AccountPage));
            // Government topic pages (opened from GovernmentPage)
            Routing.RegisterRoute(nameof(Views.InterpreterDispatchPage), typeof(Views.InterpreterDispatchPage));
            Routing.RegisterRoute(nameof(Views.DisabilityCertificatePage), typeof(Views.DisabilityCertificatePage));
            Routing.RegisterRoute(nameof(Views.ProceduresPage), typeof(Views.ProceduresPage));
            Routing.RegisterRoute(nameof(Views.AssistiveDevicesPage), typeof(Views.AssistiveDevicesPage));
            Routing.RegisterRoute(nameof(Views.DisabilityPensionPage), typeof(Views.DisabilityPensionPage));
            // 子育て topic pages (opened from ChildRaisingPage)
            Routing.RegisterRoute(nameof(Views.HearingChildSupportPage), typeof(Views.HearingChildSupportPage));
            Routing.RegisterRoute(nameof(Views.ParentReviewsPage), typeof(Views.ParentReviewsPage));
            Routing.RegisterRoute(nameof(Views.ChildCommunicationPage), typeof(Views.ChildCommunicationPage));
            Routing.RegisterRoute(nameof(Views.ChildPlacesPage), typeof(Views.ChildPlacesPage));
            // 学び topic pages (opened from KnowledgePage)
            Routing.RegisterRoute(nameof(Views.SignLanguageLearningPage), typeof(Views.SignLanguageLearningPage));
            Routing.RegisterRoute(nameof(Views.DeafCulturePage), typeof(Views.DeafCulturePage));
            Routing.RegisterRoute(nameof(Views.HearingLossPage), typeof(Views.HearingLossPage));
            Routing.RegisterRoute(nameof(Views.RightsAndLawsPage), typeof(Views.RightsAndLawsPage));
            Routing.RegisterRoute(nameof(Views.DeafChildRaisingPage), typeof(Views.DeafChildRaisingPage));

            SizeChanged += (_, _) => UpdateSidebarForWidth(Width); // phones/tablets; desktop windows are handled in App.xaml.cs
            Navigated += (_, _) => CloseSidebarIfOverlay();

            // Light/dark switch at the top right of every page
            Navigated += (_, _) => AddThemeToggle(CurrentPage);
            if (Application.Current is { } app)
                app.RequestedThemeChanged += (_, _) => AddThemeToggle(CurrentPage);
        }

        // ---- Light / dark switch (top right) ----

        private const string ThemeToggleId = "ThemeToggle";

        /// <summary>
        /// Puts the light/dark switch in the page's toolbar (shown at the top right) and sets its label for the
        /// current theme: it shows the mode you'll switch TO. The choice is remembered (Services/ThemeSettings.cs).
        /// </summary>
        private static void AddThemeToggle(Page? page)
        {
            if (page is null)
                return;

            var toggle = page.ToolbarItems.FirstOrDefault(t => t.AutomationId == ThemeToggleId);
            if (toggle is null)
            {
                toggle = new ToolbarItem { AutomationId = ThemeToggleId, Order = ToolbarItemOrder.Primary, Priority = 100 };
                toggle.Clicked += (_, _) => ThemeSettings.Toggle();
                page.ToolbarItems.Add(toggle);
            }

            toggle.Text = ThemeSettings.IsDark ? "☀ ライトモード" : "🌙 ダークモード";
            SemanticProperties.SetDescription(toggle, ThemeSettings.IsDark ? "ライトモードに切り替える" : "ダークモードに切り替える");
        }

        // ---- Sidebar (flyout) that adapts to the screen size ----

        /// <summary>Windows at least this wide (in device-independent units) keep the sidebar pinned open.</summary>
        private const double PinnedSidebarMinWidth = 800;

        /// <summary>
        /// Wide windows: sidebar always visible (Locked). Narrow windows and phones: sidebar hidden behind the ☰ button
        /// and slides in over the page when opened (Flyout).
        /// </summary>
        public void UpdateSidebarForWidth(double width)
        {
            if (width <= 0)
                return;

            var wanted = width >= PinnedSidebarMinWidth ? FlyoutBehavior.Locked : FlyoutBehavior.Flyout;
            if (FlyoutBehavior != wanted)
            {
                FlyoutBehavior = wanted;
                FlyoutIsPresented = false;
            }
        }

        /// <summary>After choosing a page from the slide-in sidebar, close it so the page is visible.</summary>
        private void CloseSidebarIfOverlay()
        {
            if (FlyoutBehavior == FlyoutBehavior.Flyout)
                FlyoutIsPresented = false;
        }

        /// <summary>Opens the ManoLink (About) tab. Absolute route ("//"), like GoToEntry, so it never stacks a duplicate.</summary>
        async void GoToAbout(object? sender, EventArgs e)
        {
            await Shell.Current.GoToAsync($"//{nameof(AboutPage)}");
        }

        /// <summary>
        /// トップページへ戻す: always go back to the start page (EntryPage), from anywhere.
        /// "//EntryPage" is an absolute route to the root ShellContent, so it clears every page opened on top
        /// instead of stacking another EntryPage (the old relative route could throw Shell's relative-routing exception).
        /// </summary>
        async void GoToEntry(object? sender, EventArgs e)
        {
            await Shell.Current.GoToAsync($"//{nameof(EntryPage)}");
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

        async void GoToTrouble(object sender, EventArgs e)
        {
            await Shell.Current.GoToAsync(nameof(TroublePage));
        }

        async void GoToAccount(object? sender, EventArgs e)
        {
            await Shell.Current.GoToAsync(nameof(AccountPage));
        }

        async void GoToMed(object sender, EventArgs e)
        {
            await Shell.Current.GoToAsync(nameof(MedicinePage));
        }
        async void GoToSchool(object? sender, EventArgs e)
        {
            await Shell.Current.GoToAsync(nameof(SchoolPage));
        }
        async void GoToWelfare(object sender, EventArgs e)
        {
            await Shell.Current.GoToAsync(nameof(WelfarePage));
        }
    }
}
