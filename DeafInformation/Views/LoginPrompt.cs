using DeafInformation.Services;

namespace DeafInformation.Views;

/// <summary>Asks people to sign in before something that needs an account (star ratings).</summary>
public static class LoginPrompt
{
	/// <summary>True when signed in. Otherwise offers the login page, which returns here afterwards, and gives false.</summary>
	public static async Task<bool> EnsureSignedInAsync()
	{
		await AccountService.LoadAsync();
		if (AccountService.Current is not null)
			return true;
		if (await Shell.Current.DisplayAlertAsync("ログインが必要です", "星の評価をつけるには、ログインが必要です。", "ログイン・新規登録", "やめる"))
			await Shell.Current.GoToAsync($"{nameof(AccountPage)}?return=true");
		return false;
	}
}
