using System.Net;
using System.Net.Http.Json;
using DeafInformation.Models;

namespace DeafInformation.Services;

/// <summary>A forum request failed; Message is already written for the user (in Japanese).</summary>
public class ForumException(string message) : Exception(message);

/// <summary>Talks to the forum part of the server (ratings-api/src/forum.ts).</summary>
public class ForumService
{
	public const int MaxNickname = 30;
	public const int MaxTitle = 120;
	public const int MaxBody = 5000;

	private const string NicknameKey = "forum-nickname";

	private static HttpClient Http => ApiClient.Http;
	private static string Device => Uri.EscapeDataString(ApiClient.DeviceId);

	/// <summary>The account's nickname, or the one this device last posted with (remembered so people don't retype it).</summary>
	public static string SavedNickname
	{
		get => AccountService.Current?.Nickname ?? Preferences.Default.Get(NicknameKey, "");
		set => Preferences.Default.Set(NicknameKey, value.Trim());
	}

	public enum Sort { New, Helpful, Unanswered }

	public Task<List<QuestionSummary>> ListAsync(string? category, string? search, Sort sort) => Run(async () =>
	{
		var url = $"forum/questions?deviceId={Device}&sort={sort switch { Sort.Helpful => "helpful", Sort.Unanswered => "unanswered", _ => "new" }}";
		if (!string.IsNullOrEmpty(category)) url += $"&category={Uri.EscapeDataString(category)}";
		if (!string.IsNullOrWhiteSpace(search)) url += $"&q={Uri.EscapeDataString(search.Trim())}";
		return await Read<List<QuestionSummary>>(await Http.GetAsync(url));
	});

	public Task<QuestionWithAnswers> GetAsync(int questionId) => Run(async () =>
		await Read<QuestionWithAnswers>(await Http.GetAsync($"forum/questions/{questionId}?deviceId={Device}")));

	/// <summary>Posts a new question and returns its id. asStaff: carry the ✓ スタッフ mark (ignored unless the account is staff).</summary>
	public Task<int> AskAsync(string nickname, string category, string title, string body, bool asStaff) => Run(async () =>
	{
		var response = await Http.PostAsJsonAsync("forum/questions",
			new { deviceId = ApiClient.DeviceId, nickname, category, title, body, asStaff });
		return (await Read<IdResult>(response)).Id;
	});

	public Task AnswerAsync(int questionId, string nickname, string body, bool asStaff) => Run(async () =>
		await Read<IdResult>(await Http.PostAsJsonAsync($"forum/questions/{questionId}/answers",
			new { deviceId = ApiClient.DeviceId, nickname, body, asStaff })));

	/// <summary>Toggles this device's 役に立った vote on a question or answer.</summary>
	public Task ToggleHelpfulAsync(string targetType, int targetId) => Run(async () =>
		await Read<object>(await Http.PostAsJsonAsync("forum/votes",
			new { deviceId = ApiClient.DeviceId, targetType, targetId })));

	/// <summary>Marks an answer as the one that solved the question (null to un-mark). Only the asker can do this.</summary>
	public Task SetSolvedAsync(int questionId, int? answerId) => Run(async () =>
		await Read<object>(await Http.PostAsJsonAsync($"forum/questions/{questionId}/accept",
			new { deviceId = ApiClient.DeviceId, answerId })));

	public Task ReportAsync(string targetType, int targetId, string reason) => Run(async () =>
		await Read<object>(await Http.PostAsJsonAsync("forum/reports",
			new { deviceId = ApiClient.DeviceId, targetType, targetId, reason })));

	public Task DeleteQuestionAsync(int questionId) => Run(async () =>
		await Read<object>(await Http.DeleteAsync($"forum/questions/{questionId}?deviceId={Device}")));

	public Task DeleteAnswerAsync(int answerId) => Run(async () =>
		await Read<object>(await Http.DeleteAsync($"forum/answers/{answerId}?deviceId={Device}")));

	// ---- Helpers ----

	private record IdResult(int Id);

	private static async Task<T> Read<T>(HttpResponseMessage response)
	{
		if (!response.IsSuccessStatusCode)
		{
			if (await AccountService.ErrorCodeAsync(response) == "reserved_name")
				throw new ForumException(AccountService.ReservedName);
			throw new ForumException(response.StatusCode switch
			{
				HttpStatusCode.Unauthorized => "ログインの有効期限が切れました。もう一度お試しください。",
				HttpStatusCode.TooManyRequests => "短い時間に投稿が多すぎます。しばらくしてからもう一度お試しください。",
				HttpStatusCode.NotFound => "この投稿は削除されたか、非表示になりました。",
				HttpStatusCode.Forbidden => "この操作は、質問した人だけができます。",
				HttpStatusCode.BadRequest => "入力内容を確認してください（空欄や文字数オーバーがないか）。",
				_ => "サーバーでエラーが起きました。しばらくしてからもう一度お試しください。",
			});
		}
		return await response.Content.ReadFromJsonAsync<T>()
			?? throw new ForumException("サーバーから空の応答がありました。");
	}

	private static async Task<T> Run<T>(Func<Task<T>> call)
	{
		try
		{
			return await call();
		}
		catch (Exception ex) when (ApiClient.IsNetworkError(ex))
		{
			throw new ForumException("サーバーに接続できませんでした。インターネット接続を確認してください。");
		}
	}

	private static Task Run(Func<Task<object>> call) => Run<object>(call);
	private static Task Run(Func<Task<IdResult>> call) => Run<IdResult>(call);
}
