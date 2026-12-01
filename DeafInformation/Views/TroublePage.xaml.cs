using DeafInformation.Models;
using DeafInformation.Services;

namespace DeafInformation.Views;

/// <summary>
/// 困っている: a question-and-answer forum where deaf people post troubles (discrimination, barriers,
/// procedures...) and others who have been through the same thing answer. Server side: ratings-api/src/forum.ts.
/// </summary>
public partial class TroublePage : ContentPage
{
	private readonly ForumService _forum = new();

	private string? _category;                          // null = all categories
	private ForumService.Sort _sort = ForumService.Sort.New;

	private readonly Dictionary<string, Button> _categoryChips = new();
	private readonly Dictionary<ForumService.Sort, Button> _sortChips = new();

	public TroublePage()
	{
		InitializeComponent();
		BuildChips();
	}

	// Reload every time the page is shown, so new questions/answers appear after asking or answering.
	protected override async void OnAppearing()
	{
		base.OnAppearing();
		await LoadAsync();
	}

	private async Task LoadAsync()
	{
		try
		{
			QuestionList.ItemsSource = await _forum.ListAsync(_category, SearchBox.Text, _sort);
			ShowStatus(null);
			EmptyLabel.Text = string.IsNullOrWhiteSpace(SearchBox.Text) && _category is null && _sort == ForumService.Sort.New
				? "まだ質問がありません。最初の質問をしてみましょう。"
				: "条件に合う質問はありません。";
		}
		catch (ForumException ex)
		{
			ShowStatus(ex.Message);
		}
		finally
		{
			Refresher.IsRefreshing = false;
		}
	}

	private async void OnRefreshing(object? sender, EventArgs e) => await LoadAsync();

	private async void OnSearch(object? sender, EventArgs e) => await LoadAsync();

	private async void OnAskClicked(object? sender, EventArgs e) =>
		await Shell.Current.GoToAsync(nameof(AskQuestionPage));

	private async void OnQuestionSelected(object? sender, SelectionChangedEventArgs e)
	{
		if (e.CurrentSelection.FirstOrDefault() is not QuestionSummary question)
			return;
		QuestionList.SelectedItem = null; // so the same question can be opened again later
		await Shell.Current.GoToAsync($"{nameof(QuestionPage)}?id={question.Id}");
	}

	// ---- Category and sort chips ----

	private void BuildChips()
	{
		AddChip(CategoryBar, "すべて", async () => { _category = null; await ChipsChanged(); }, _categoryChips, "");
		foreach (var category in ForumCategories.All)
		{
			var key = category.Key;
			AddChip(CategoryBar, category.Label, async () => { _category = key; await ChipsChanged(); }, _categoryChips, key);
		}

		AddChip(SortBar, "新着順", async () => { _sort = ForumService.Sort.New; await ChipsChanged(); }, _sortChips, ForumService.Sort.New);
		AddChip(SortBar, "役に立った順", async () => { _sort = ForumService.Sort.Helpful; await ChipsChanged(); }, _sortChips, ForumService.Sort.Helpful);
		AddChip(SortBar, "回答募集中", async () => { _sort = ForumService.Sort.Unanswered; await ChipsChanged(); }, _sortChips, ForumService.Sort.Unanswered);

		RefreshChips();
	}

	private async Task ChipsChanged()
	{
		RefreshChips();
		await LoadAsync();
	}

	private void RefreshChips()
	{
		foreach (var (key, chip) in _categoryChips)
			SetChipOn(chip, key == (_category ?? ""));
		foreach (var (sort, chip) in _sortChips)
			SetChipOn(chip, sort == _sort);
	}

	private static void AddChip<TKey>(FlexLayout bar, string text, Func<Task> onClick, Dictionary<TKey, Button> chips, TKey key) where TKey : notnull
	{
		var chip = new Button { Text = text };
		chip.Clicked += async (_, _) => await onClick();
		bar.Children.Add(chip);
		chips[key] = chip;
	}

	private void SetChipOn(Button chip, bool on)
	{
		chip.Style = (Style)Resources[on ? "ChipOn" : "ChipOff"];
		SemanticProperties.SetDescription(chip, on ? $"{chip.Text}（選択中）" : chip.Text);
	}

	private void ShowStatus(string? message)
	{
		StatusLabel.Text = message;
		StatusLabel.IsVisible = message is not null;
	}
}
