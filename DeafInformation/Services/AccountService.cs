using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace DeafInformation.Services;

/// <summary>
/// The signed-in account. Username is for signing in; Nickname is what others see. Staff: ManoLink staff or admin,
/// used only to show staff options (the server checks the account itself).
/// </summary>
public record AccountUser(string Username, string Nickname, bool Staff = false);

/// <summary>An account request failed; Message is already written for the user (in Japanese).</summary>
public class AccountException(string message) : Exception(message);

/// <summary>
/// The account for this app (the same accounts as the website, ratings-api/src/auth.ts): a user name and password.
/// An email address is optional and is added on the website. Star ratings need one. While signed in, every request carries the session token
/// (<see cref="SessionHandler"/>) and the server acts as the account, for the forum too.
/// </summary>
public static partial class AccountService
{
	private const string TokenKey = "session-token"; // SecureStorage
	private const string UserKey = "session-user";   // Preferences

	/// <summary>Only ManoLink staff may use names that sound like staff (ratings-api/src/names.ts).</summary>
	internal const string ReservedName = "「公式」「運営」「スタッフ」「管理者」「マノリンク」など、マノリンクの運営者とまちがえられる名前は使えません。別の名前にしてください。";

	private static Task? _loading;

	public static AccountUser? Current { get; private set; }
	internal static string? Token { get; private set; }

	/// <summary>Reads the saved session, once. Await this before looking at <see cref="Current"/>.</summary>
	public static Task LoadAsync() => _loading ??= LoadSavedAsync();

	private static async Task LoadSavedAsync()
	{
		try
		{
			var token = await SecureStorage.Default.GetAsync(TokenKey);
			var user = JsonSerializer.Deserialize<AccountUser>(Preferences.Default.Get(UserKey, "null"));
			if (!string.IsNullOrEmpty(token) && user is not null)
				(Token, Current) = (token, user);
		}
		catch (Exception)
		{
			// The saved session can't be read (for example after the phone was restored from a backup): start signed out.
			Forget();
		}
	}

	/// <summary>The public key for the bot check at sign-up (Views/CheckPage.cs), or null while the server doesn't ask for one.</summary>
	public static async Task<string?> GetCheckKeyAsync()
	{
		using var response = await SendAsync(new HttpRequestMessage(HttpMethod.Get, "auth/options"));
		return (await response.Content.ReadFromJsonAsync<OptionsResult>())?.CheckKey;
	}

	private record OptionsResult(string? CheckKey);

	public static Task SignUpAsync(string username, string password, string nickname, string? check) =>
		// The device ID moves what this device already rated and posted into the account.
		StartAsync("auth/signup", new { username, password, nickname, deviceId = ApiClient.DeviceId, check });

	public static Task LoginAsync(string username, string password) => StartAsync("auth/login", new { username, password });

	public static async Task LogoutAsync()
	{
		try
		{
			(await ApiClient.Http.PostAsync("auth/logout", null)).Dispose();
		}
		catch (Exception ex) when (ApiClient.IsNetworkError(ex))
		{
			// Signed out here anyway
		}
		EndSession();
	}

	/// <summary>Also signs out every other device.</summary>
	public static async Task ChangePasswordAsync(string password, string newPassword) =>
		(await SendAsync(new HttpRequestMessage(HttpMethod.Put, "auth/password") { Content = JsonContent.Create(new { password, newPassword }) })).Dispose();

	public static async Task DeleteAsync(string password)
	{
		await SendAsync(new HttpRequestMessage(HttpMethod.Delete, "auth/me") { Content = JsonContent.Create(new { password }) });
		EndSession();
	}

	/// <summary>Asks the server for the account again (it may have become staff, or stopped being so). Quiet when that fails.</summary>
	public static async Task RefreshAsync()
	{
		await LoadAsync();
		var token = Token;
		if (token is null)
			return;
		try
		{
			using var response = await ApiClient.Http.GetAsync("auth/me");
			if (response.IsSuccessStatusCode && await response.Content.ReadFromJsonAsync<MeResult>() is { } me && token == Token)
			{
				Current = me.User;
				Preferences.Default.Set(UserKey, JsonSerializer.Serialize(me.User));
			}
		}
		catch (Exception ex) when (ApiClient.IsNetworkError(ex))
		{
			// Keep what we know
		}
	}

	private record MeResult(AccountUser User);

	/// <summary>
	/// Signed out (by the user, or because the session expired). The device also gets a new anonymous ID,
	/// because the old one may now belong to the account.
	/// </summary>
	internal static void EndSession()
	{
		Forget();
		ApiClient.ResetDeviceId();
	}

	private static void Forget()
	{
		(Token, Current) = (null, null);
		Preferences.Default.Remove(UserKey);
		try { SecureStorage.Default.Remove(TokenKey); } catch (Exception) { /* nothing saved that can be read */ }
	}

	private record SessionResult(string Token, AccountUser User);

	private static async Task StartAsync(string path, object body)
	{
		await LoadAsync();
		using var response = await SendAsync(new HttpRequestMessage(HttpMethod.Post, path) { Content = JsonContent.Create(body) });
		var session = await response.Content.ReadFromJsonAsync<SessionResult>()
			?? throw new AccountException("サーバーから空の応答がありました。");
		(Token, Current) = (session.Token, session.User);
		try
		{
			await SecureStorage.Default.SetAsync(TokenKey, session.Token);
			Preferences.Default.Set(UserKey, JsonSerializer.Serialize(session.User));
		}
		catch (Exception)
		{
			// No secure place to keep the token on this device: stay signed in until the app closes. Never save it unprotected.
		}
	}

	private static async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request)
	{
		HttpResponseMessage response;
		try
		{
			response = await ApiClient.Http.SendAsync(request);
		}
		catch (Exception ex) when (ApiClient.IsNetworkError(ex))
		{
			throw new AccountException("サーバーに接続できませんでした。インターネット接続を確認してください。");
		}
		if (response.IsSuccessStatusCode)
			return response;
		throw new AccountException(await ErrorCodeAsync(response) switch
		{
			"username_taken" => "このユーザー名はすでに使われています。別の名前にしてください。",
			"bad_username" => "ユーザー名は、半角の英数字と「_」で3〜20文字にしてください。",
			"bad_password" when request.Method == HttpMethod.Delete => "パスワードが違います。",
			"bad_password" => "パスワードは8文字以上にしてください。",
			"wrong_password" => "今のパスワードが違います。",
			"check_failed" => "人による操作かどうかを確認できませんでした。もう一度お試しください。",
			"too_many_signups" => "今日は、お使いのネットワークからこれ以上アカウントを作れません。明日またお試しください。",
			"same_password" => "新しいパスワードが、今のパスワードと同じです。別のパスワードにしてください。",
			"reserved_name" => ReservedName,
			"bad_nickname" => "ニックネームを入力してください（30文字まで）。",
			"bad_login" => "ユーザー名またはパスワードが違います。",
			"too_many_attempts" => "パスワードの間違いが5回続いたため、このユーザー名でのログインを止めました。15分たつと、またログインできます。メールアドレスを登録している方は、お知らせのメールのリンクから一度ログインすると、このアプリでもすぐにログインできます。",
			"session_expired" or "login_required" => "ログインの有効期限が切れました。もう一度ログインしてください。",
			_ => "サーバーでエラーが起きました。しばらくしてからもう一度お試しください。",
		});
	}

	/// <summary>The server's error code (such as "login_required"), or null.</summary>
	internal static async Task<string?> ErrorCodeAsync(HttpResponseMessage response)
	{
		try
		{
			using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
			return doc.RootElement.ValueKind == JsonValueKind.Object && doc.RootElement.TryGetProperty("code", out var code) ? code.GetString() : null;
		}
		catch (JsonException)
		{
			return null;
		}
	}

	/// <summary>
	/// Adds the session token to every request. When the server says the session is over, signs out here too and,
	/// for a request that only reads, asks again without it, so lists still load.
	/// </summary>
	internal sealed partial class SessionHandler() : DelegatingHandler(new HttpClientHandler())
	{
		protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
		{
			await LoadAsync();
			var token = Token;
			if (token is not null)
				request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);

			var response = await base.SendAsync(request, cancellationToken);
			if (response.StatusCode != System.Net.HttpStatusCode.Unauthorized)
				return response;
			await response.Content.LoadIntoBufferAsync(cancellationToken); // so the caller can read it as well
			if (await ErrorCodeAsync(response) is not ("session_expired" or "login_required"))
				return response;

			var reading = request.Method == HttpMethod.Get;
			// Without a token, a refused read means this device's ID belongs to an account: it needs a new one.
			if (token is not null ? token == Token : reading)
				EndSession();
			if (!reading)
				return response;

			response.Dispose();
			var url = DeviceIdParameter().Replace(request.RequestUri!.AbsoluteUri, $"deviceId={ApiClient.DeviceId}");
			return await base.SendAsync(new HttpRequestMessage(HttpMethod.Get, url), cancellationToken);
		}

		[GeneratedRegex("deviceId=[^&]*")]
		private static partial Regex DeviceIdParameter();
	}
}
