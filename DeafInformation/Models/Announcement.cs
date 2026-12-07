using System.ComponentModel;
using System.Runtime.CompilerServices;

namespace DeafInformation.Models;

/// <summary>An official announcement (お知らせ) posted by the site admin, shown on the ニュース page.</summary>
public class Announcement : INotifyPropertyChanged
{
    private const int CollapsedLines = 3;
    private bool _expanded;

    public int Id { get; set; }
    /// <summary>important / notice / update / event (see ratings-api/migrations/0003_create_news.sql).</summary>
    public string Category { get; set; } = "notice";
    public string Title { get; set; } = "";
    public string Body { get; set; } = "";
    public bool Pinned { get; set; }
    public long PublishedAt { get; set; }

    public bool IsImportant => Category == "important";

    public string CategoryLabel => Category switch
    {
        "important" => "重要",
        "update" => "アプリ更新",
        "event" => "イベント",
        _ => "お知らせ",
    };

    /// <summary>Label color per category (重要 is red).</summary>
    public Color CategoryColor => Category switch
    {
        "important" => Color.FromArgb("#C62828"),
        "update" => Color.FromArgb("#2E7D32"),
        "event" => Color.FromArgb("#6A1B9A"),
        _ => Color.FromArgb("#1776CF"), // BrandBlue
    };

    /// <summary>e.g. "2026年12月1日" (Japan time).</summary>
    public string DateText =>
        DateTimeOffset.FromUnixTimeSeconds(PublishedAt).ToOffset(TimeSpan.FromHours(9)).ToString("yyyy年M月d日");

    /// <summary>Whether the full body is shown. Long posts start collapsed to a few lines.</summary>
    public bool Expanded
    {
        get => _expanded;
        set
        {
            if (_expanded == value) return;
            _expanded = value;
            OnPropertyChanged();
            OnPropertyChanged(nameof(BodyMaxLines));
            OnPropertyChanged(nameof(ToggleText));
        }
    }

    /// <summary>Short posts never need the 続きを読む toggle.</summary>
    public bool IsLong => Body.Length > 120 || Body.Count(c => c == '\n') >= CollapsedLines;

    /// <summary>-1 means no limit (MAUI's Label.MaxLines default).</summary>
    public int BodyMaxLines => Expanded || !IsLong ? -1 : CollapsedLines;
    public string ToggleText => Expanded ? "閉じる ▲" : "続きを読む ▼";

    public event PropertyChangedEventHandler? PropertyChanged;
    private void OnPropertyChanged([CallerMemberName] string? name = null) =>
        PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(name));
}
