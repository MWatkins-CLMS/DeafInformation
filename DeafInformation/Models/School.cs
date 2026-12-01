namespace DeafInformation.Models;

public class School : RatedItem
{
    public required string SchoolName { get; set; }
    /// <summary>Teacher(s) to show, e.g. "山田 先生" or "山田 先生・佐藤 先生".</summary>
    public string? Teachers { get; set; }
    /// <summary>都道府県, e.g. "大阪府".</summary>
    public required string Prefecture { get; set; }
    /// <summary>Rest of the address after the prefecture (optional).</summary>
    public string? Address { get; set; }

    public string FullAddress => string.IsNullOrWhiteSpace(Address) ? Prefecture : $"{Prefecture}{Address}";
}
