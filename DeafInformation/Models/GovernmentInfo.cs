namespace DeafInformation.Models;

/// <summary>
/// Entries for the pages behind the buttons on the 政府 (Government) page.
///
/// SAMPLE DATA: the summaries describe real programs in general terms, and each link points to the
/// source organization's main site. Before release, check every summary and replace each Url with the
/// exact page that explains that program.
/// </summary>
public static class GovernmentInfo
{
    // Main sites of the source organizations
    private const string Mhlw = "https://www.mhlw.go.jp/";              // 厚生労働省
    private const string Nenkin = "https://www.nenkin.go.jp/";          // 日本年金機構
    private const string GovOnline = "https://www.gov-online.go.jp/";   // 政府広報オンライン
    private const string Shakyo = "https://www.shakyo.or.jp/";          // 全国社会福祉協議会
    private const string RelayService = "https://www.nftrs.or.jp/";     // 日本財団電話リレーサービス
    private const string Jfd = "https://www.jfd.or.jp/";                // 全日本ろうあ連盟
    private const string Zennancho = "https://www.zennancho.or.jp/";    // 全日本難聴者・中途失聴者団体連合会
    private const string MynaPortal = "https://myna.go.jp/";            // マイナポータル
    private const string EGov = "https://www.e-gov.go.jp/";             // e-Gov
    private const string TechnoAids = "https://www.techno-aids.or.jp/"; // テクノエイド協会

    /// <summary>福祉サービス (WelfarePage)</summary>
    public static readonly IReadOnlyList<InfoLink> Welfare =
    [
        new("障害福祉サービス", Mhlw,
            "障害者総合支援法にもとづく支援です。生活や仕事の支援などがあり、市区町村の障害福祉の窓口で申し込みます。",
            "厚生労働省"),
        new("社会福祉協議会の相談・支援", Shakyo,
            "各地域の社会福祉協議会（社協）が、福祉の相談や生活の支援を行っています。困ったときの相談先の一つです。",
            "全国社会福祉協議会"),
        new("電話リレーサービス", RelayService,
            "通訳オペレーターが手話や文字と音声を通訳し、きこえない人ときこえる人の電話をつなぐ公共のサービスです。",
            "日本財団電話リレーサービス"),
    ];

    /// <summary>手話通訳者・要約筆記者の派遣 (InterpreterDispatchPage)</summary>
    public static readonly IReadOnlyList<InfoLink> InterpreterDispatch =
    [
        new("意思疎通支援事業（手話通訳者・要約筆記者の派遣）", Mhlw,
            "市区町村が、病院や役所の手続きなどの場面に手話通訳者や要約筆記者を派遣します。多くの自治体で無料です。",
            "厚生労働省"),
        new("手話・情報保障について", Jfd,
            "ろう者の団体として、手話通訳の制度や情報保障の取り組み、各地の協会の情報をまとめています。",
            "全日本ろうあ連盟"),
        new("要約筆記について", Zennancho,
            "話の内容をその場で文字にして伝える要約筆記について、利用のしかたや関連する情報を紹介しています。",
            "全日本難聴者・中途失聴者団体連合会"),
    ];

    /// <summary>障害者手帳・資格（しかく） (DisabilityCertificatePage)</summary>
    public static readonly IReadOnlyList<InfoLink> DisabilityCertificate =
    [
        new("身体障害者手帳（聴覚障害）", Mhlw,
            "聴力の程度によって等級が決まります。指定医の診断書をそえて、市区町村の窓口で申請します。",
            "厚生労働省"),
        new("障害者手帳で受けられる支援", GovOnline,
            "手帳があると、税金の控除や公共交通の割引など、さまざまな支援を受けられる場合があります。",
            "政府広報オンライン"),
        new("マイナポータルでの確認・手続き", MynaPortal,
            "マイナンバーカードを使って、行政の手続きの一部をオンラインで行ったり、情報を確認したりできます。",
            "マイナポータル（デジタル庁）"),
    ];

    /// <summary>各種手続き (ProceduresPage)</summary>
    public static readonly IReadOnlyList<InfoLink> Procedures =
    [
        new("市区町村の障害福祉の窓口", GovOnline,
            "手帳や福祉サービス、通訳派遣などの多くの手続きは、住んでいる市区町村の障害福祉の窓口が担当しています。",
            "政府広報オンライン"),
        new("オンラインでの申請（マイナポータル）", MynaPortal,
            "子育てや介護などの一部の手続きは、窓口に行かずにオンラインで申請できます。",
            "マイナポータル（デジタル庁）"),
        new("国の手続き・法令の情報（e-Gov）", EGov,
            "国の行政手続きの電子申請や、法令の検索ができる政府の総合窓口です。",
            "e-Gov（デジタル庁）"),
    ];

    /// <summary>補聴器・日常生活用具の支給 (AssistiveDevicesPage)</summary>
    public static readonly IReadOnlyList<InfoLink> AssistiveDevices =
    [
        new("補装具費支給制度（補聴器）", Mhlw,
            "身体障害者手帳を持つ人は、補聴器の購入や修理の費用の支給を受けられます。自己負担は原則1割です。",
            "厚生労働省"),
        new("日常生活用具給付等事業", Mhlw,
            "市区町村が、光で知らせる屋内信号装置など、生活に必要な用具を給付・貸与します。内容は自治体ごとに違います。",
            "厚生労働省"),
        new("福祉用具の情報", TechnoAids,
            "補聴器などの福祉用具について、種類や選び方などの情報を提供しています。",
            "テクノエイド協会"),
    ];

    /// <summary>障害年金・手当 (DisabilityPensionPage)</summary>
    public static readonly IReadOnlyList<InfoLink> DisabilityPension =
    [
        new("障害基礎年金", Nenkin,
            "病気やけがで障害が残った人が、障害の程度などの条件を満たすと受け取れる国民年金の年金です。",
            "日本年金機構"),
        new("障害厚生年金", Nenkin,
            "初めて医師の診察を受けた日に厚生年金に加入していた人が、条件を満たすと受け取れる年金です。",
            "日本年金機構"),
        new("特別障害者手当", Mhlw,
            "重い障害があり、日常生活でいつも特別な介護が必要な20歳以上の在宅の人に支給される手当です。",
            "厚生労働省"),
    ];
}
