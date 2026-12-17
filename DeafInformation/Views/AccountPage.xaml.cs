using System.Text.RegularExpressions;
using DeafInformation.Services;

namespace DeafInformation.Views;

/// <summary>
/// ログイン / 新規登録, or the signed-in account (log out, delete). Opened as "AccountPage?return=true" from a page
/// that needs an account, it goes back there after signing in.
/// </summary>
[QueryProperty(nameof(Return), "return")]
public partial class AccountPage : ContentPage
{
	private bool _signingUp;

	public AccountPage()
	{
		InitializeComponent();
	}

	public string Return { get; set; } = "";

	protected override async void OnAppearing()
	{
		base.OnAppearing();
		await AccountService.LoadAsync();
		Refresh();
		await AccountService.RefreshAsync();
		Refresh();
	}

	private void Refresh()
	{
		var user = AccountService.Current;
		SignedInView.IsVisible = user is not null;
		SignedOutView.IsVisible = user is null;
		WelcomeLabel.Text = $"{user?.Nickname} さん";
		UsernameLabel.Text = $"ユーザー名：{user?.Username}";

		FormTitle.Text = _signingUp ? "アカウントを作る" : "ログイン";
		SubmitButton.Text = FormTitle.Text;
		SwitchButton.Text = _signingUp ? "すでにアカウントを持っている方はこちら（ログイン）" : "アカウントを持っていない方はこちら（新規登録）";
		SignUpNotice.IsVisible = NicknameBox.IsVisible = ConfirmBox.IsVisible = _signingUp;
	}

	private void OnSwitchClicked(object? sender, EventArgs e)
	{
		_signingUp = !_signingUp;
		ShowError(ErrorLabel, null);
		Refresh();
	}

	private void OnShowPasswordChanged(object? sender, CheckedChangedEventArgs e) =>
		PasswordEntry.IsPassword = ConfirmEntry.IsPassword = !e.Value;

	private async void OnSubmitClicked(object? sender, EventArgs e)
	{
		var username = UsernameEntry.Text?.Trim() ?? "";
		var nickname = NicknameEntry.Text?.Trim() ?? "";
		var password = PasswordEntry.Text ?? "";

		var problem =
			!Regex.IsMatch(username, "^[A-Za-z0-9_]{3,20}$") ? "ユーザー名は、半角の英数字と「_」で3〜20文字にしてください。" :
			_signingUp && nickname.Length == 0 ? "ニックネームを入力してください。" :
			password.Length < 8 ? "パスワードは8文字以上にしてください。" :
			_signingUp && password != (ConfirmEntry.Text ?? "") ? "確認用のパスワードが一致しません。" :
			null;
		ShowError(ErrorLabel, problem);
		if (problem is not null)
			return;

		SubmitButton.IsEnabled = false;
		try
		{
			if (_signingUp)
			{
				string? check = null;
				if (await AccountService.GetCheckKeyAsync() is { Length: > 0 } key && (check = await CheckPage.RunAsync(Navigation, key)) is null)
					return; // gave up
				await AccountService.SignUpAsync(username, password, nickname, check);
			}
			else
				await AccountService.LoginAsync(username, password);
			PasswordEntry.Text = ConfirmEntry.Text = "";
			if (Return == "true")
				await Shell.Current.GoToAsync("..");
			else
				Refresh();
		}
		catch (AccountException ex)
		{
			ShowError(ErrorLabel, ex.Message);
		}
		finally
		{
			SubmitButton.IsEnabled = true;
		}
	}

	private async void OnChangePasswordClicked(object? sender, EventArgs e)
	{
		var (now, next) = (CurrentPasswordEntry.Text ?? "", NewPasswordEntry.Text ?? "");
		var problem =
			now.Length == 0 ? "今のパスワードを入力してください。" :
			next.Length < 8 ? "新しいパスワードは8文字以上にしてください。" :
			next != (NewPasswordAgainEntry.Text ?? "") ? "確認用のパスワードが一致しません。" :
			null;
		ShowError(ChangeErrorLabel, problem);
		if (problem is not null)
			return;

		ChangePasswordButton.IsEnabled = false;
		try
		{
			await AccountService.ChangePasswordAsync(now, next);
			CurrentPasswordEntry.Text = NewPasswordEntry.Text = NewPasswordAgainEntry.Text = "";
			await DisplayAlertAsync("アカウント", "パスワードを変更しました。ほかの端末やウェブサイトでは、新しいパスワードでもう一度ログインしてください。", "OK");
		}
		catch (AccountException ex)
		{
			ShowError(ChangeErrorLabel, ex.Message);
			Refresh(); // the session may have ended
		}
		finally
		{
			ChangePasswordButton.IsEnabled = true;
		}
	}

	private async void OnLogoutClicked(object? sender, EventArgs e)
	{
		await AccountService.LogoutAsync();
		Refresh();
	}

	private async void OnDeleteClicked(object? sender, EventArgs e)
	{
		ShowError(DeleteErrorLabel, null);
		if (!await DisplayAlertAsync("アカウントを削除", "アカウントを削除します。元に戻せません。よろしいですか？", "削除する", "やめる"))
			return;
		DeleteButton.IsEnabled = false;
		try
		{
			await AccountService.DeleteAsync(DeletePasswordEntry.Text ?? "");
			await DisplayAlertAsync("アカウント", "アカウントを削除しました。", "OK");
		}
		catch (AccountException ex)
		{
			ShowError(DeleteErrorLabel, ex.Message);
		}
		finally
		{
			DeletePasswordEntry.Text = "";
			DeleteButton.IsEnabled = true;
			Refresh();
		}
	}

	private static void ShowError(Label label, string? message)
	{
		label.Text = message;
		label.IsVisible = message is not null;
	}
}
