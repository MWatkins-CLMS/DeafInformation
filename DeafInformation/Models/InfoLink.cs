namespace DeafInformation.Models;

/// <summary>One entry on an information list page (e.g. the Government topic pages).</summary>
/// <param name="Name">Name of the program, service or page.</param>
/// <param name="Url">Link to the page that explains it (opens in the browser).</param>
/// <param name="Summary">Short summary of the explanation.</param>
/// <param name="Source">Who provides the information (e.g. 厚生労働省).</param>
public sealed record InfoLink(string Name, string Url, string Summary, string Source)
{
    public string SourceText => $"出典：{Source}";
}
