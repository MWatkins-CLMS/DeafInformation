using System.Collections.ObjectModel;
using DeafInformation.Models;
using DeafInformation.Services;

namespace DeafInformation.Views.Controls;

/// <summary>
/// Map area + filters (deaf-friendliness rating, category, visible map area) + rated event list.
/// Used by EventPage and CareerPage. Call Setup() once from the page's constructor and
/// LoadRatingsAsync() from the page's OnAppearing.
/// </summary>
public partial class EventListView : ContentView
{
	private readonly RatingService _ratings = new();
	private readonly ObservableCollection<EventInfo> _shownEvents = new(); // what the list displays after filtering
	private IReadOnlyList<EventInfo> _allEvents = [];

	// ---- Current filter choices ----
	private int _minStars;                                   // 0 = any rating; 1-5 = average must be at least this
	private readonly HashSet<EventCategory> _selectedCategories = new(); // empty = all; otherwise events in ANY selected category
	private MapBounds? _visibleMapArea;                      // null = no map limit; otherwise only events inside it (plus events with no location)
	private bool _interpreterOnly;                           // true = only events with a sign language interpreter

	private readonly Dictionary<int, Button> _ratingChips = new();
	private readonly Dictionary<bool, Button> _interpreterChips = new();
	private readonly Dictionary<EventCategory, Button> _categoryChips = new();
	private readonly List<(Button Chip, MapBounds? Area)> _mapPreviewChips = new();

	public EventListView()
	{
		InitializeComponent();
		EventLists.ItemsSource = _shownEvents;
		EventLists.SelectionChanged += OnEventSelected;
	}

	/// <summary>Fills the control with a page's events and the categories its filter should offer.</summary>
	public void Setup(string listHeader, IReadOnlyList<EventInfo> events, IReadOnlyList<EventCategory> categories)
	{
		ListHeaderLabel.Text = listHeader;
		_allEvents = events;

		BuildFilterChips(categories);
		SetFilterPanelOpen(false);
		BuildMapPreviewChips();
		ShowMap(_allEvents);
		ApplyFilters();
	}

	/// <summary>Loads everyone's ratings from the server; call from the page's OnAppearing.</summary>
	public async Task LoadRatingsAsync()
	{
		var ok = await _ratings.LoadIntoAsync(_allEvents);
		ShowStatus(ok ? null : "評価を読み込めませんでした。インターネット接続を確認してください。");
		ApplyFilters(); // averages just changed, so the rating filter may now match differently
	}

	// ---- Filtering ----

	/// <summary>Rebuilds the visible list from all events using the current rating, category, interpreter and map-area choices.</summary>
	private void ApplyFilters()
	{
		var matches = _allEvents.Where(e =>
			PassesRating(e) &&
			(!_interpreterOnly || e.HasInterpreter) &&
			(_selectedCategories.Count == 0 || e.Categories.Any(_selectedCategories.Contains)) &&
			(_visibleMapArea is not { } area || !e.HasLocation || area.Contains(e.Latitude!.Value, e.Longitude!.Value)))
			.ToList();

		_shownEvents.Clear();
		foreach (var e in matches)
			_shownEvents.Add(e);

		ResultCountLabel.Text = $"{_allEvents.Count}件中 {matches.Count}件を表示"
			+ (_visibleMapArea is null ? "" : "（地図の表示範囲内。オンラインなど場所のないイベントは常に表示）");
		UpdateFilterSummary();
	}

	// ---- Opening and closing the filter panel ----

	private void OnFilterToggleClicked(object? sender, EventArgs e) => SetFilterPanelOpen(!FilterPanel.IsVisible);

	private void OnFilterBarTapped(object? sender, TappedEventArgs e) => SetFilterPanelOpen(!FilterPanel.IsVisible);

	private void SetFilterPanelOpen(bool open)
	{
		FilterPanel.IsVisible = open;
		FilterToggleButton.Text = open ? "閉じる ▲" : "開く ▼";
		SemanticProperties.SetDescription(FilterToggleButton, open ? "絞り込み条件を閉じる" : "絞り込み条件を開く");
	}

	/// <summary>One-line description of the active filters, shown on the bar so they're visible even when the panel is closed.</summary>
	private void UpdateFilterSummary()
	{
		var parts = new List<string>();
		if (_minStars > 0)
			parts.Add(_minStars == RatedItem.MaxRating ? "★5" : $"★{_minStars}以上");
		parts.AddRange(_categoryChips.Keys.Where(_selectedCategories.Contains).Select(c => c.Label));
		if (_interpreterOnly)
			parts.Add("手話通訳あり");

		FilterSummaryLabel.Text = parts.Count == 0 ? "条件なし（すべて表示）" : string.Join("・", parts);
	}

	private bool PassesRating(EventInfo e)
	{
		if (_minStars == 0)
			return true;
		// Compare against the average as shown (one decimal place), so "★ 4.0" always passes "★4以上".
		return e.RatingCount > 0 && Math.Round(e.AverageRating, 1) >= _minStars;
	}

	private void BuildFilterChips(IReadOnlyList<EventCategory> categories)
	{
		// Deaf-friendliness: one choice at a time.
		AddChip(RatingFilterBar, "すべて", () => SetMinStars(0), _ratingChips, 0);
		for (var stars = 1; stars <= RatedItem.MaxRating; stars++)
		{
			var s = stars;
			AddChip(RatingFilterBar, s == RatedItem.MaxRating ? "★5" : $"★{s}以上", () => SetMinStars(s), _ratingChips, s);
		}

		// Categories: any number can be on; none on means all.
		foreach (var category in categories)
		{
			var c = category;
			AddChip(TypeFilterBar, c.Label, () => ToggleCategory(c), _categoryChips, c);
		}

		// Sign language interpreter: one choice at a time.
		AddChip(InterpreterFilterBar, "指定なし", () => SetInterpreterOnly(false), _interpreterChips, false);
		AddChip(InterpreterFilterBar, "手話通訳ありのみ", () => SetInterpreterOnly(true), _interpreterChips, true);

		RefreshChips();
	}

	private void SetInterpreterOnly(bool only)
	{
		_interpreterOnly = only;
		RefreshChips();
		ApplyFilters();
	}

	private void SetMinStars(int stars)
	{
		_minStars = stars;
		RefreshChips();
		ApplyFilters();
	}

	private void ToggleCategory(EventCategory category)
	{
		if (!_selectedCategories.Remove(category))
			_selectedCategories.Add(category);
		RefreshChips();
		ApplyFilters();
	}

	private void RefreshChips()
	{
		foreach (var (stars, chip) in _ratingChips)
			SetChipOn(chip, stars == _minStars);
		foreach (var (category, chip) in _categoryChips)
			SetChipOn(chip, _selectedCategories.Contains(category));
		foreach (var (only, chip) in _interpreterChips)
			SetChipOn(chip, only == _interpreterOnly);
		foreach (var (chip, area) in _mapPreviewChips)
			SetChipOn(chip, Nullable.Equals(area, _visibleMapArea));
	}

	private static void AddChip<TKey>(FlexLayout bar, string text, Action onClick, Dictionary<TKey, Button> chips, TKey key) where TKey : notnull
	{
		var chip = new Button { Text = text };
		chip.Clicked += (_, _) => onClick();
		bar.Children.Add(chip);
		chips[key] = chip;
	}

	private void SetChipOn(Button chip, bool on)
	{
		chip.Style = (Style)Resources[on ? "ChipOn" : "ChipOff"];
		SemanticProperties.SetDescription(chip, on ? $"{chip.Text}（選択中）" : chip.Text);
	}

	// ---- Map ----

	/// <summary>
	/// PLUG-IN POINT FOR THE MAP API: call this whenever the user moves or zooms the map, with the area now on screen
	/// (for example from the map's visible-region-changed event, using MapBounds.FromCenter). Pass null to stop
	/// limiting the list by the map. The list updates immediately.
	/// </summary>
	public void OnMapViewportChanged(MapBounds? visibleArea)
	{
		_visibleMapArea = visibleArea;
		RefreshChips();
		ApplyFilters();
	}

	/// <summary>
	/// PLUG-IN POINT FOR THE MAP API. Right now this only fills in the placeholder text.
	/// When the map is ready: create the map control here, set it as MapHost.Content (replacing the placeholder,
	/// including the temporary map-position buttons), add one pin per event that HasLocation, and hook the map's
	/// visible-region-changed event up to OnMapViewportChanged.
	/// </summary>
	private void ShowMap(IReadOnlyCollection<EventInfo> events)
	{
		var pinned = events.Count(e => e.HasLocation);
		MapPlaceholderDetail.Text = $"地図に表示できるイベント：{pinned}件 / {events.Count}件";
	}

	/// <summary>
	/// PLUG-IN POINT FOR THE MAP API. Called when an event in the list is tapped.
	/// When the map is ready: move the map to this event's Latitude/Longitude and highlight its pin.
	/// </summary>
	private void FocusMapOn(EventInfo selected)
	{
		MapPlaceholderDetail.Text = selected.HasLocation
			? $"選択中：{selected.Title}（{selected.Latitude:0.0000}, {selected.Longitude:0.0000}）"
			: $"選択中：{selected.Title}（地図の位置情報なし）";
	}

	/// <summary>
	/// TEMPORARY stand-in for moving the real map: each button "moves the map" to an area and calls
	/// OnMapViewportChanged exactly as the real map will. Delete this (and MapPreviewBar) once the map exists.
	/// </summary>
	private void BuildMapPreviewChips()
	{
		(string Label, MapBounds? Area)[] areas =
		[
			("全域", null),
			("大阪周辺", MapBounds.FromCenter(34.69, 135.50, 0.30, 0.40)),
			("神戸周辺", MapBounds.FromCenter(34.69, 135.19, 0.30, 0.40)),
			("京都周辺", MapBounds.FromCenter(35.01, 135.77, 0.30, 0.40)),
		];
		foreach (var (label, area) in areas)
		{
			var chip = new Button { Text = label };
			chip.Clicked += (_, _) => OnMapViewportChanged(area);
			MapPreviewBar.Children.Add(chip);
			_mapPreviewChips.Add((chip, area));
		}
		RefreshChips();
	}

	private void OnEventSelected(object? sender, SelectionChangedEventArgs e)
	{
		if (e.CurrentSelection.FirstOrDefault() is EventInfo selected)
			FocusMapOn(selected);
	}

	// ---- Ratings ----

	// Called when one of the five stars is tapped. The star's number (1-5) arrives as the CommandParameter.
	// The list is deliberately NOT re-filtered here, so an event doesn't vanish while the user is rating it.
	private async void OnStarTapped(object? sender, TappedEventArgs e)
	{
		if (sender is not BindableObject { BindingContext: RatedItem item })
			return;
		if (!int.TryParse(e.Parameter?.ToString(), out var star))
			return;

		var ok = await _ratings.TapStarAsync(item, star);
		ShowStatus(ok ? null : "評価を送信できませんでした。もう一度お試しください。");
	}

	private void ShowStatus(string? message)
	{
		StatusLabel.Text = message;
		StatusLabel.IsVisible = message is not null;
	}
}
