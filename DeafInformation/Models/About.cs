using System;
using System.Collections.Generic;
using System.Text;

namespace DeafInformation.Models;

internal class About
{
    public string Title => AppInfo.Name;
    public string Version => AppInfo.VersionString;
    public string MoreInfoUrl => "https://www.google.com";
    public static string Message => "This app is written in in XAML and C# with .NET MAUI.";
}
