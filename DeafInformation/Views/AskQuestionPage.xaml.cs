using DeafInformation.Models;
using DeafInformation.Services;

namespace DeafInformation.Views;

/// <summary>Form for posting a new question to the 困っている forum.</summary>
public partial class AskQuestionPage : ContentPage
{
	private readonly ForumService _forum = new();

	public AskQuestionPage()
	{
		InitializeComponent();
		CategoryPicker.ItemsSource = ForumCategories.All.Select(c => c.Label).ToList();
		NicknameEntry.Text = ForumService.SavedNickname;
		StaffChoice.IsVisible = AccountService.Current?.Staff == true;
	}

	private async void OnSubmitClicked(object? sender, EventArgs e)
	{
		var nickname = NicknameEntry.Text?.Trim() ?? "";
		var title = TitleEntry.Text?.Trim() ?? "";
		var body = BodyEditor.Text?.Trim() ?? "";

		var problem =
			nickname.Length == 0 ? "ニックネームを入力してください。" :
			CategoryPicker.SelectedIndex < 0 ? "カテゴリーを選んでください。" :
			title.Length == 0 ? "タイトルを入力してください。" :
			body.Length == 0 ? "くわしい内容を入力してください。" :
			null;
		if (problem is not null)
		{
			ShowError(problem);
			return;
		}

		SubmitButton.IsEnabled = false;
		try
		{
			var category = ForumCategories.All[CategoryPicker.SelectedIndex].Key;
			var id = await _forum.AskAsync(nickname, category, title, body, asStaff: StaffChoice.IsVisible && StaffCheckBox.IsChecked);
			ForumService.SavedNickname = nickname;

			// Replace this form with the new question, so "back" returns to the list rather than the form.
			await Shell.Current.GoToAsync($"../{nameof(QuestionPage)}?id={id}");
		}
		catch (ForumException ex)
		{
			ShowError(ex.Message);
		}
		finally
		{
			SubmitButton.IsEnabled = true;
		}
	}

	private void ShowError(string message)
	{
		ErrorLabel.Text = message;
		ErrorLabel.IsVisible = true;
	}
}
