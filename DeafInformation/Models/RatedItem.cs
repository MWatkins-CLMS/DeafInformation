using System.ComponentModel;
using System.Runtime.CompilerServices;

namespace DeafInformation.Models;

/// <summary>
/// Base for any list entry that people can give 1-5 stars (clinics, schools, ...).
/// Holds this device's own rating plus everyone's average from the shared ratings server.
/// </summary>
public abstract class RatedItem : INotifyPropertyChanged
{
    public const int MaxRating = 5;

    private int _rating;
    private double _averageRating;
    private int _ratingCount;

    /// <summary>
    /// Stable ID the shared ratings server stores ratings under. Lowercase letters, digits and hyphens only,
    /// unique across ALL pages (prefix it, e.g. "school-..."), and never changed once people have rated it.
    /// </summary>
    public required string Id { get; init; }

    /// <summary>This device's own rating, from 0 (not rated) to <see cref="MaxRating"/>.</summary>
    public int Rating
    {
        get => _rating;
        set
        {
            var clamped = Math.Clamp(value, 0, MaxRating);
            if (_rating == clamped)
                return;
            _rating = clamped;
            OnPropertyChanged();
            OnPropertyChanged(nameof(RatingText));
        }
    }

    /// <summary>Average of everyone's ratings (0 when nobody has rated yet).</summary>
    public double AverageRating
    {
        get => _averageRating;
        set
        {
            if (_averageRating.Equals(value))
                return;
            _averageRating = value;
            OnPropertyChanged();
            OnPropertyChanged(nameof(AverageText));
        }
    }

    /// <summary>How many people have rated this entry.</summary>
    public int RatingCount
    {
        get => _ratingCount;
        set
        {
            if (_ratingCount == value)
                return;
            _ratingCount = value;
            OnPropertyChanged();
            OnPropertyChanged(nameof(AverageText));
        }
    }

    public string RatingText => Rating == 0 ? "未評価" : $"{Rating} / {MaxRating}";

    public string AverageText => RatingCount == 0
        ? "まだ評価はありません"
        : $"★ {AverageRating:0.0} / {MaxRating}（{RatingCount}件）";

    public event PropertyChangedEventHandler? PropertyChanged;

    protected void OnPropertyChanged([CallerMemberName] string? propertyName = null) =>
        PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(propertyName));
}
