using System.Collections.ObjectModel;
using System.Text.Json;
using DeafInformation.Models;
using DeafInformation.Services;

namespace DeafInformation.Views.Controls;

/// <summary>
/// Map (国土地理院 tiles via Leaflet) + filters (deaf-friendliness rating, category, interpreter, visible map area)
/// + rated event list. Used by EventPage, CareerPage and MapPage. Call Setup() once from the page's constructor and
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
		ApplyFilters(); // also sends the pins once the map page reports "ready"
	}

	/// <summary>Turns on one category filter (by its Key), e.g. so a page can open already showing only 体験 events.</summary>
	public void SelectCategory(string key)
	{
		var category = _categoryChips.Keys.FirstOrDefault(c => c.Key == key);
		if (category is null)
			return;
		_selectedCategories.Clear();
		_selectedCategories.Add(category);
		RefreshChips();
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
			PassesNonMapFilters(e) &&
			(_visibleMapArea is not { } area || !e.HasLocation || area.Contains(e.Latitude!.Value, e.Longitude!.Value)))
			.ToList();

		// Only rebuild the list if it actually changed, so panning the map doesn't reset the list's scroll position.
		if (!matches.SequenceEqual(_shownEvents))
		{
			var selected = EventLists.SelectedItem;
			_suppressMapFocus = true; // restoring the selection must not move the map back to it
			_shownEvents.Clear();
			foreach (var e in matches)
				_shownEvents.Add(e);
			if (selected is EventInfo s && matches.Contains(s))
				EventLists.SelectedItem = s;
			_suppressMapFocus = false;
		}

		ResultCountLabel.Text = $"{_allEvents.Count}件中 {matches.Count}件を表示"
			+ (_visibleMapArea is null ? "" : "（地図の表示範囲内。オンラインなど場所のないイベントは常に表示）");
		UpdateFilterSummary();
		UpdateMapPins();
	}

	/// <summary>Rating, category and interpreter filters (everything except the map area).</summary>
	private bool PassesNonMapFilters(EventInfo e) =>
		PassesRating(e) &&
		(!_interpreterOnly || e.HasInterpreter) &&
		(_selectedCategories.Count == 0 || e.Categories.Any(_selectedCategories.Contains));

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

	// ---- Map (Resources/Raw/wwwroot/index.html: Leaflet + 地理院タイル) ----

	private bool _mapReady;
	private string? _lastPinsMessage;
	private bool _suppressMapFocus; // true while the list changes selection itself (not the user tapping a list item)

	/// <summary>The map moved or zoomed: show only events inside the visible area (null = no map limit).</summary>
	public void OnMapViewportChanged(MapBounds? visibleArea)
	{
		_visibleMapArea = visibleArea;
		ApplyFilters();
	}

	/// <summary>
	/// Sends the map the events to pin: those that pass the rating / category / interpreter filters and have a
	/// location. (The map-area filter isn't applied here, so pins just off-screen still appear when you pan.)
	/// </summary>
	private void UpdateMapPins()
	{
		if (!_mapReady)
			return;

		var pins = _allEvents
			.Where(e => e.HasLocation && PassesNonMapFilters(e))
			.Select(e => new { id = e.Id, title = e.Title, sub = e.DateText, lat = e.Latitude, lon = e.Longitude });
		var message = JsonSerializer.Serialize(new { type = "pins", pins });
		if (message == _lastPinsMessage)
			return; // nothing changed; don't redraw
		_lastPinsMessage = message;
		MapView.SendRawMessage(message);
	}

	/// <summary>Moves the map to the event and highlights its pin.</summary>
	private void FocusMapOn(EventInfo selected)
	{
		if (_mapReady && selected.HasLocation)
			MapView.SendRawMessage(JsonSerializer.Serialize(new { type = "focus", id = selected.Id }));
	}

	/// <summary>Messages from the map page (see the comment at the top of index.html).</summary>
	private void OnMapMessage(object? sender, HybridWebViewRawMessageReceivedEventArgs e)
	{
		if (string.IsNullOrEmpty(e.Message))
			return;
		try
		{
			using var doc = JsonDocument.Parse(e.Message);
			var root = doc.RootElement;
			switch (root.GetProperty("type").GetString())
			{
				case "ready":
					_mapReady = true;
					_lastPinsMessage = null;
					UpdateMapPins();
					break;

				case "viewport":
					OnMapViewportChanged(new MapBounds(
						root.GetProperty("north").GetDouble(), root.GetProperty("south").GetDouble(),
						root.GetProperty("east").GetDouble(), root.GetProperty("west").GetDouble()));
					break;

				case "select":
					var id = root.GetProperty("id").GetString();
					var tapped = _shownEvents.FirstOrDefault(ev => ev.Id == id);
					if (tapped is not null)
					{
						_suppressMapFocus = true; // the map already highlighted it; don't send it back
						EventLists.SelectedItem = tapped;
						EventLists.ScrollTo(tapped, position: ScrollToPosition.Start, animate: true);
						_suppressMapFocus = false;
					}
					break;
			}
		}
		catch (Exception ex) when (ex is JsonException or KeyNotFoundException or InvalidOperationException)
		{
			// Ignore malformed messages from the map page.
		}
	}

	private void OnEventSelected(object? sender, SelectionChangedEventArgs e)
	{
		if (!_suppressMapFocus && e.CurrentSelection.FirstOrDefault() is EventInfo selected)
			FocusMapOn(selected);
	}

	// ---- Ratings ----

	// Called when one of the five stars is tapped. The star's number (1-5) arrives as the CommandParameter.
	// Rating needs an account, so signed-out people are offered the login page instead.
	// The list is deliberately NOT re-filtered here, so an event doesn't vanish while the user is rating it.
	private async void OnStarTapped(object? sender, TappedEventArgs e)
	{
		if (sender is not BindableObject { BindingContext: RatedItem item })
			return;
		if (!int.TryParse(e.Parameter?.ToString(), out var star))
			return;

		if (!await LoginPrompt.EnsureSignedInAsync())
			return;

		ShowStatus(await _ratings.TapStarAsync(item, star));
	}

	private void ShowStatus(string? message)
	{
		StatusLabel.Text = message;
		StatusLabel.IsVisible = message is not null;
	}
}
