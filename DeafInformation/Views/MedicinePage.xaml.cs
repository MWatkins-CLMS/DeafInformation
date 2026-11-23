using DeafInformation.Models;

namespace DeafInformation.Views;

public partial class MedicinePage : ContentPage
{
	public MedicinePage()
	{
		InitializeComponent();

		MedicineLists.ItemsSource = GetMedicines();
	}

	private List<Medicine> GetMedicines()
	{
		return new List<Medicine>
		{
			new Medicine{ DoctorName = "石川", StoreName = "ララ歯院", Location = "〒532-0002 大阪府大阪市淀川区東三国", Reviews = "5" },
			new Medicine{ DoctorName = "谷口", StoreName = "谷口内科クリニック", Location = "666-0035 兵庫県川西市", Reviews = "5" }

		};
	}
}