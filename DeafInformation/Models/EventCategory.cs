namespace DeafInformation.Models;

/// <summary>A kind of event, shown as a filter button and under the event's title. Each page has its own set.</summary>
public sealed record EventCategory(string Key, string Label);

/// <summary>Categories for the general Event page (イベント).</summary>
public static class EventCategories
{
    public static readonly EventCategory SignLanguage = new("sign-language", "手話イベント");
    public static readonly EventCategory SocialGathering = new("social", "交流会");
    public static readonly EventCategory CulturalWorkshop = new("cultural", "文化ワークショップ・講演");
    /// <summary>Hands-on events to try something (sports, crafts...). EntryPage's やってみたい opens the Event page filtered to this.</summary>
    public static readonly EventCategory Experience = new("experience", "体験");

    /// <summary>In the order the filter buttons show them.</summary>
    public static readonly EventCategory[] All = [SignLanguage, SocialGathering, CulturalWorkshop, Experience];
}

/// <summary>Categories for the work / professional events on the Career page (仕事).</summary>
public static class CareerEventCategories
{
    public static readonly EventCategory JobFair = new("job-fair", "就職説明会・面接会");
    public static readonly EventCategory CompanyVisit = new("company", "企業説明会・職場見学");
    public static readonly EventCategory SkillTraining = new("training", "職業訓練・セミナー");
    public static readonly EventCategory Networking = new("networking", "交流会・ネットワーキング");

    /// <summary>In the order the filter buttons show them.</summary>
    public static readonly EventCategory[] All = [JobFair, CompanyVisit, SkillTraining, Networking];
}
