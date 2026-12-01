using System.Globalization;

namespace DeafInformation.Models;

/// <summary>An event listed on the Event or Career page. (Named EventInfo because "event" is a C# keyword.)</summary>
public class EventInfo : RatedItem
{
    private static readonly CultureInfo Japanese = CultureInfo.GetCultureInfo("ja-JP");

    public required string Title { get; set; }
    public string? Organizer { get; set; }
    /// <summary>What kind of event this is; can be several, e.g. [EventCategories.SignLanguage, EventCategories.SocialGathering].</summary>
    public IReadOnlyList<EventCategory> Categories { get; init; } = [];
    /// <summary>True when a sign language interpreter (手話通訳) is provided at the event.</summary>
    public bool HasInterpreter { get; init; }
    public required DateTime StartsAt { get; set; }
    /// <summary>Venue name, e.g. "○○会館".</summary>
    public string? Venue { get; set; }
    /// <summary>都道府県, e.g. "大阪府".</summary>
    public required string Prefecture { get; set; }
    /// <summary>Rest of the address after the prefecture (optional).</summary>
    public string? Address { get; set; }

    /// <summary>Map position for the map at the top of the page. Leave null if unknown; the event is then listed but not pinned.</summary>
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }

    public bool HasLocation => Latitude is not null && Longitude is not null;

    /// <summary>e.g. "手話イベント・交流会"</summary>
    public string TypesText => string.Join("・", Categories.Select(c => c.Label));

    /// <summary>e.g. "2027年1月16日（土）13:00"</summary>
    public string DateText => StartsAt.ToString("yyyy年M月d日（ddd）H:mm", Japanese);

    public string PlaceText
    {
        get
        {
            var address = string.IsNullOrWhiteSpace(Address) ? Prefecture : $"{Prefecture}{Address}";
            return string.IsNullOrWhiteSpace(Venue) ? address : $"{Venue}（{address}）";
        }
    }
}
