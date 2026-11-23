using DeafInformation.Models;

namespace DeafInformation.Views;

public partial class AboutPage : ContentPage
{
	public AboutPage()
	{
		InitializeComponent();

	}

	private async void LearnMore_Clicked(object sender, EventArgs e)
	{
        if (BindingContext is Models.About)
		{
			// Navigate to specified Url
			try
			{
				Uri uri = new Uri("https://www.google.com");
				await Browser.Default.OpenAsync(uri, BrowserLaunchMode.SystemPreferred);
			}catch (Exception)
			{
				//Binding Error
			}
		}
	}
}