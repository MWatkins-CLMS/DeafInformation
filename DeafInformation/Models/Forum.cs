namespace DeafInformation.Models;

/// <summary>A forum category. Key is what the server stores; it must match CATEGORIES in ratings-api/src/forum.ts.</summary>
public sealed record ForumCategory(string Key, string Label);

public static class ForumCategories
{
    public static readonly ForumCategory[] All =
    [
        new("discrimination", "差別・偏見"),
        new("work", "職場・仕事"),
        new("school", "学校・教育"),
        new("medical", "医療・病院"),
        new("government", "行政・手続き"),
        new("daily-life", "日常生活のバリア"),
        new("communication", "手話・コミュニケーション"),
        new("other", "その他"),
    ];

    public static string Label(string key) => All.FirstOrDefault(c => c.Key == key)?.Label ?? "その他";
}

/// <summary>Shared formatting for forum posts.</summary>
public static class ForumText
{
    /// <summary>"たった今", "5分前", "3時間前", "2日前", or a date for older posts.</summary>
    public static string TimeAgo(long unixSeconds)
    {
        var posted = DateTimeOffset.FromUnixTimeSeconds(unixSeconds);
        var age = DateTimeOffset.UtcNow - posted;
        if (age.TotalMinutes < 1) return "たった今";
        if (age.TotalHours < 1) return $"{(int)age.TotalMinutes}分前";
        if (age.TotalDays < 1) return $"{(int)age.TotalHours}時間前";
        if (age.TotalDays < 30) return $"{(int)age.TotalDays}日前";
        return posted.ToLocalTime().ToString("yyyy年M月d日");
    }
}

/// <summary>One row in the question list.</summary>
public class QuestionSummary
{
    public int Id { get; set; }
    public string Nickname { get; set; } = "";
    public string Category { get; set; } = "";
    public string Title { get; set; } = "";
    public string Excerpt { get; set; } = "";
    public long CreatedAt { get; set; }
    public int AnswerCount { get; set; }
    public int HelpfulCount { get; set; }
    public bool Solved { get; set; }
    public bool Mine { get; set; }
    /// <summary>Carries the ✓ スタッフ mark; only the server decides (ratings-api/src/names.ts).</summary>
    public bool Staff { get; set; }

    public string CategoryLabel => ForumCategories.Label(Category);
    public string MetaText => $"{Nickname}・{ForumText.TimeAgo(CreatedAt)}" + (Mine ? "（あなた）" : "");
    public string AnswerText => AnswerCount == 0 ? "回答はまだありません" : $"回答 {AnswerCount}件";
    public string HelpfulText => $"役に立った {HelpfulCount}";
    public bool Unanswered => AnswerCount == 0;
}

/// <summary>A question with its full text, shown on the question page.</summary>
public class QuestionDetail
{
    public int Id { get; set; }
    public string Nickname { get; set; } = "";
    public string Category { get; set; } = "";
    public string Title { get; set; } = "";
    public string Body { get; set; } = "";
    public long CreatedAt { get; set; }
    public int? AcceptedAnswerId { get; set; }
    public int HelpfulCount { get; set; }
    public bool VotedByMe { get; set; }
    public bool Mine { get; set; }
    /// <summary>Carries the ✓ スタッフ mark; only the server decides (ratings-api/src/names.ts).</summary>
    public bool Staff { get; set; }

    public string CategoryLabel => ForumCategories.Label(Category);
    public string MetaText => $"{Nickname}・{ForumText.TimeAgo(CreatedAt)}" + (Mine ? "（あなた）" : "");
    public string HelpfulButtonText => VotedByMe ? $"✓ 役に立った {HelpfulCount}" : $"役に立った {HelpfulCount}";
    public bool Solved => AcceptedAnswerId is not null;
}

/// <summary>An answer to a question.</summary>
public class ForumAnswer
{
    public int Id { get; set; }
    public string Nickname { get; set; } = "";
    public string Body { get; set; } = "";
    public long CreatedAt { get; set; }
    public int HelpfulCount { get; set; }
    public bool VotedByMe { get; set; }
    public bool Mine { get; set; }
    /// <summary>Carries the ✓ スタッフ mark; only the server decides (ratings-api/src/names.ts).</summary>
    public bool Staff { get; set; }
    public bool Accepted { get; set; }

    /// <summary>Set by the app: true when this device asked the question, so it may mark this answer as solved.</summary>
    public bool CanAccept { get; set; }

    public string MetaText => $"{Nickname}・{ForumText.TimeAgo(CreatedAt)}" + (Mine ? "（あなた）" : "");
    public string HelpfulButtonText => VotedByMe ? $"✓ 役に立った {HelpfulCount}" : $"役に立った {HelpfulCount}";
    public string AcceptButtonText => Accepted ? "解決の印を外す" : "これで解決した";
}

public class QuestionWithAnswers
{
    public QuestionDetail Question { get; set; } = new();
    public List<ForumAnswer> Answers { get; set; } = [];
}
