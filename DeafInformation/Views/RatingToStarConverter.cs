using System.Globalization;

namespace DeafInformation.Views;

/// <summary>Turns a rating into a filled (★) or empty (☆) star for the star number given as ConverterParameter.</summary>
public class RatingToStarConverter : IValueConverter
{
	public object Convert(object? value, Type targetType, object? parameter, CultureInfo culture)
	{
		var rating = value is int r ? r : 0;
		var star = int.TryParse(parameter?.ToString(), out var s) ? s : 0;
		return rating >= star ? "★" : "☆";
	}

	public object ConvertBack(object? value, Type targetType, object? parameter, CultureInfo culture) =>
		throw new NotSupportedException();
}
