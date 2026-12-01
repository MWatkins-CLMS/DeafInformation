using Microsoft.Extensions.DependencyInjection;

namespace DeafInformation
{
    public partial class App : Application
    {
        public App()
        {
            InitializeComponent();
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