using System.Net.Http.Json;
using System.Text.Json.Serialization;
using DeafInformation.Models;

namespace DeafInformation.Services;

/// <summary>One clinic's shared rating, as returned by the ratings API.</summary>
public record RatingSummary(
	[property: JsonPropertyName("clinicId")] string ClinicId,
	[property: JsonPropertyName("average")] double Average,
	[property: JsonPropertyName("count")] int Count,
	[property: JsonPropertyName("myRating")] int MyRating);

/// <summary>
/// Talks to the ratings API (the Cloudflare Worker in /ratings-api).
/// Every device gets an anonymous random ID; each device has one rating per clinic.
/// </summary>
public class RatingService
{
	// Server address and device ID live in ApiClient (shared with the forum).
	private static HttpClient Http => ApiClient.Http;
	private static string DeviceId => ApiClient.DeviceId;

	/// <summary>Shared ratings for every clinic that has at least one rating.</summary>
	public async Task<IReadOnlyDictionary<string, RatingSummary>> GetAllAsync(CancellationToken ct = default)
	{
		var list = await Http.GetFromJsonAsync<List<RatingSummary>>(
			$"ratings?deviceId={Uri.EscapeDataString(DeviceId)}", ct) ?? [];
		return list.ToDictionary(s => s.ClinicId);
	}

	/// <summary>Sets this device's rating (1-5) for a clinic and returns the clinic's new summary.</summary>
	public async Task<RatingSummary> SetAsync(string clinicId, int stars, CancellationToken ct = default)
	{
		var response = await Http.PutAsJsonAsync(
			$"ratings/{Uri.EscapeDataString(clinicId)}", new { deviceId = DeviceId, stars }, ct);
		return await ReadSummaryAsync(response, ct);
	}

	/// <summary>Removes this device's rating for a clinic and returns the clinic's new summary.</summary>
	public async Task<RatingSummary> ClearAsync(string clinicId, CancellationToken ct = default)
	{
		var response = await Http.DeleteAsync(
			$"ratings/{Uri.EscapeDataString(clinicId)}?deviceId={Uri.EscapeDataString(DeviceId)}", ct);
		return await ReadSummaryAsync(response, ct);
	}

	// ---- Helpers used by list pages (Medicine, School, ...) ----

	private bool _busy;

	/// <summary>Fills in everyone's average and this device's rating for each item. Returns false if the server couldn't be reached.</summary>
	public async Task<bool> LoadIntoAsync(IEnumerable<RatedItem> items)
	{
		try
		{
			var summaries = await GetAllAsync();
			foreach (var item in items)
			{
				summaries.TryGetValue(item.Id, out var summary);
				Apply(item, summary);
			}
			return true;
		}
		catch (Exception ex) when (IsNetworkError(ex))
		{
			return false;
		}
	}

	/// <summary>
	/// Handles a tap on star number <paramref name="star"/> (1-5): sets this device's rating,
	/// or clears it when the same star is tapped again. Returns false if the server didn't save it
	/// (the item is put back as it was). Taps while a previous one is still sending are ignored.
	/// </summary>
	public async Task<bool> TapStarAsync(RatedItem item, int star)
	{
		if (_busy)
			return true;

		var previous = item.Rating;
		var clearing = previous == star;
		item.Rating = clearing ? 0 : star; // show the change straight away

		_busy = true;
		try
		{
			Apply(item, clearing ? await ClearAsync(item.Id) : await SetAsync(item.Id, star));
			return true;
		}
		catch (Exception ex) when (IsNetworkError(ex))
		{
			item.Rating = previous;
			return false;
		}
		finally
		{
			_busy = false;
		}
	}

	private static void Apply(RatedItem item, RatingSummary? summary)
	{
		item.AverageRating = summary?.Average ?? 0;
		item.RatingCount = summary?.Count ?? 0;
		item.Rating = summary?.MyRating ?? 0;
	}

	private static bool IsNetworkError(Exception ex) => ApiClient.IsNetworkError(ex);

	private static async Task<RatingSummary> ReadSummaryAsync(HttpResponseMessage response, CancellationToken ct)
	{
		response.EnsureSuccessStatusCode();
		return await response.Content.ReadFromJsonAsync<RatingSummary>(ct)
			?? throw new InvalidOperationException("Empty response from ratings API");
	}
}
