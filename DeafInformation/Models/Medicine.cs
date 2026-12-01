namespace DeafInformation.Models;

public class Medicine : RatedItem
{
    public required string StoreName { get; set; }
    public string? DoctorName { get; set; }
    public required string Location { get; set; }
    public string? Reviews { get; set; }
    public string? StoreLogo { get; set; }
}
