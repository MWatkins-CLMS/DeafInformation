using DeafInformation.Models;
using DeafInformation.Services;

namespace DeafInformation.Views;

/// <summary>One forum question with its answers. Opened as "QuestionPage?id=123".</summary>
[QueryProperty(nameof(QuestionId), "id")]
public partial class QuestionPage : ContentPage
{
	private static readonly string[] ReportReasons =
	[
		"個人がわかる情報が書かれている",
		"嫌がらせ・差別的な内容",
		"宣伝・スパム",
		"その他",
	];

	private readonly ForumService _forum = new();
	private QuestionDetail? _question;
	private bool _busy;

	public QuestionPage()
	{
		InitializeComponent();
		NicknameEntry.Text = ForumService.SavedNickname;
	}

	public string QuestionId { get; set; } = "";

	protected override async void OnAppearing()
	{
		base.OnAppearing();
		await LoadAsync();
	}

	private async Task LoadAsync()
	{
		if (!int.TryParse(QuestionId, out var id))
			return;
		try
		{
			var data = await _forum.GetAsync(id);
			Show(data);
			ShowStatus(null);
		}
		catch (ForumException ex)
		{
			ShowStatus(ex.Message);
		}
	}

	private void Show(QuestionWithAnswers data)
	{
		var q = _question = data.Question;
		CategoryLabel.Text = q.CategoryLabel;
		SolvedBadge.IsVisible = q.Solved;
		TitleLabel.Text = q.Title;
		QuestionMetaLabel.Text = q.MetaText;
		QuestionStaffMark.IsVisible = q.Staff;
		BodyLabel.Text = q.Body;
		QuestionHelpfulButton.Text = q.HelpfulButtonText;
		DeleteQuestionButton.IsVisible = q.Mine;
		AnswerCountLabel.Text = data.Answers.Count == 0 ? "まだ回答はありません" : $"回答 {data.Answers.Count}件";

		foreach (var answer in data.Answers)
			answer.CanAccept = q.Mine;
		BindableLayout.SetItemsSource(AnswerList, data.Answers);

		QuestionSection.IsVisible = true;
		AnswerForm.IsVisible = true;
		StaffChoice.IsVisible = AccountService.Current?.Staff == true;
	}

	// ---- Actions on the question ----

	private async void OnQuestionHelpfulClicked(object? sender, EventArgs e)
	{
		if (_question is { } q)
			await DoAndReload(() => _forum.ToggleHelpfulAsync("question", q.Id));
	}

	private async void OnReportQuestionClicked(object? sender, EventArgs e)
	{
		if (_question is { } q)
			await ReportAsync("question", q.Id);
	}

	private async void OnDeleteQuestionClicked(object? sender, EventArgs e)
	{
		if (_question is not { } q)
			return;
		if (!await DisplayAlertAsync("質問を削除", "この質問と、ついた回答が見えなくなります。削除しますか？", "削除する", "やめる"))
			return;
		try
		{
			await _forum.DeleteQuestionAsync(q.Id);
			await Shell.Current.GoToAsync("..");
		}
		catch (ForumException ex)
		{
			ShowStatus(ex.Message);
		}
	}

	// ---- Actions on an answer (the answer is the tapped button's BindingContext) ----

	private async void OnAnswerHelpfulClicked(object? sender, EventArgs e)
	{
		if (AnswerOf(sender) is { } a)
			await DoAndReload(() => _forum.ToggleHelpfulAsync("answer", a.Id));
	}

	private async void OnAcceptClicked(object? sender, EventArgs e)
	{
		if (AnswerOf(sender) is { } a && _question is { } q)
			await DoAndReload(() => _forum.SetSolvedAsync(q.Id, a.Accepted ? null : a.Id));
	}

	private async void OnReportAnswerClicked(object? sender, EventArgs e)
	{
		if (AnswerOf(sender) is { } a)
			await ReportAsync("answer", a.Id);
	}

	private async void OnDeleteAnswerClicked(object? sender, EventArgs e)
	{
		if (AnswerOf(sender) is not { } a)
			return;
		if (await DisplayAlertAsync("回答を削除", "この回答を削除しますか？", "削除する", "やめる"))
			await DoAndReload(() => _forum.DeleteAnswerAsync(a.Id));
	}

	private static ForumAnswer? AnswerOf(object? sender) => (sender as BindableObject)?.BindingContext as ForumAnswer;

	// ---- Posting an answer ----

	private async void OnSubmitAnswerClicked(object? sender, EventArgs e)
	{
		if (_question is not { } q)
			return;
		var nickname = NicknameEntry.Text?.Trim() ?? "";
		var body = AnswerEditor.Text?.Trim() ?? "";
		if (nickname.Length == 0 || body.Length == 0)
		{
			ShowAnswerError(nickname.Length == 0 ? "ニックネームを入力してください。" : "回答を入力してください。");
			return;
		}

		SubmitAnswerButton.IsEnabled = false;
		try
		{
			await _forum.AnswerAsync(q.Id, nickname, body, asStaff: StaffChoice.IsVisible && StaffCheckBox.IsChecked);
			ForumService.SavedNickname = nickname;
			AnswerEditor.Text = "";
			ShowAnswerError(null);
			await LoadAsync();
		}
		catch (ForumException ex)
		{
			ShowAnswerError(ex.Message);
		}
		finally
		{
			SubmitAnswerButton.IsEnabled = true;
		}
	}

	// ---- Helpers ----

	private async Task ReportAsync(string targetType, int targetId)
	{
		var reason = await DisplayActionSheetAsync("通報する理由", "やめる", null, ReportReasons);
		if (reason is null || !ReportReasons.Contains(reason))
			return;
		if (await DoAndReload(() => _forum.ReportAsync(targetType, targetId, reason)))
			await DisplayAlertAsync("通報しました", "ご協力ありがとうございます。マノリンクのスタッフが内容を確認して、非表示にするかどうかを決めます。", "OK");
	}

	/// <summary>Runs one action (vote, accept, delete...) and then reloads the question so every count is current. Returns false if it failed.</summary>
	private async Task<bool> DoAndReload(Func<Task> action)
	{
		if (_busy)
			return false;
		_busy = true;
		try
		{
			await action();
			await LoadAsync();
			return true;
		}
		catch (ForumException ex)
		{
			ShowStatus(ex.Message);
			return false;
		}
		finally
		{
			_busy = false;
		}
	}

	private void ShowStatus(string? message)
	{
		StatusLabel.Text = message;
		StatusLabel.IsVisible = message is not null;
	}

	private void ShowAnswerError(string? message)
	{
		AnswerErrorLabel.Text = message;
		AnswerErrorLabel.IsVisible = message is not null;
	}
}
