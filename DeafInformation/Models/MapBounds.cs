namespace DeafInformation.Models;

/// <summary>The part of the map currently on screen, as latitude/longitude edges.</summary>
public readonly record struct MapBounds(double North, double South, double East, double West)
{
    /// <summary>Builds bounds from a centre point and the visible size in degrees (how most map controls report their visible region).</summary>
    public static MapBounds FromCenter(double latitude, double longitude, double latitudeSpan, double longitudeSpan) =>
        new(latitude + latitudeSpan / 2, latitude - latitudeSpan / 2, longitude + longitudeSpan / 2, longitude - longitudeSpan / 2);

    public bool Contains(double latitude, double longitude) =>
        latitude <= North && latitude >= South && longitude <= East && longitude >= West;
}
