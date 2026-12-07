using DeafInformation.Resources.Styles;
using DeafInformation.Services;

namespace DeafInformation
{
    public partial class App : Application
    {
        private ResourceDictionary? _theme;

        public App()
        {
            InitializeComponent();

            // The user's choice from the light/dark toggle (top right of every page); otherwise follow the device.
            ThemeSettings.ApplySaved(this);

#if DEBUG
            // For testing only: set the environment variable DEAFINFO_THEME=dark (or light) before launching
            // to force a theme without changing the device setting. Ignored in Release builds.
            var forced = Environment.GetEnvironmentVariable("DEAFINFO_THEME");
            if (string.Equals(forced, "dark", StringComparison.OrdinalIgnoreCase)) UserAppTheme = AppTheme.Dark;
            else if (string.Equals(forced, "light", StringComparison.OrdinalIgnoreCase)) UserAppTheme = AppTheme.Light;
#endif

            // Light / dark mode follows the device setting (unless the user chose one), and switches live.
            ApplyTheme(RequestedTheme);
            RequestedThemeChanged += (_, e) => ApplyTheme(e.RequestedTheme);
        }

        /// <summary>
        /// Puts LightTheme or DarkTheme (Resources/Styles) into the app's resources. Pages refer to those colors
        /// with {DynamicResource ...}, so they update immediately.
        /// </summary>
        private void ApplyTheme(AppTheme theme)
        {
            var dictionaries = Resources.MergedDictionaries;
            if (_theme is not null)
                dictionaries.Remove(_theme);
            _theme = theme == AppTheme.Dark ? new DarkTheme() : new LightTheme();
            dictionaries.Add(_theme);
        }

        protected override Window CreateWindow(IActivationState? activationState)
        {
            var shell = new AppShell();
            var window = new Window(shell);
            // Collapse or pin the sidebar whenever the window is resized (see AppShell.UpdateSidebarForWidth).
            window.SizeChanged += (_, _) => shell.UpdateSidebarForWidth(window.Width);
            return window;
        }
    }
}
