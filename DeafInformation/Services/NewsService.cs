using System.Net.Http.Json;
using DeafInformation.Models;

namespace DeafInformation.Services;

/// <summary>Reads the official announcements for the ニュース page (GET /news on the app's server). Read-only.</summary>
public class NewsService
{
	/// <summary>Newest announcements, pinned ones first. Returns null if the server couldn't be reached.</summary>
	public async Task<List<Announcement>?> GetAsync()
	{
		try
		{
			return await ApiClient.Http.GetFromJsonAsync<List<Announcement>>("news") ?? [];
		}
		catch (Exception ex) when (ApiClient.IsNetworkError(ex))
		{
			return null;
		}
	}
}
