namespace DeafInformation.Models;

/// <summary>
/// Entries for the pages behind the buttons on the 子育て (ChildRaising) page.
///
/// SAMPLE DATA: the summaries describe real programs and organizations in general terms, and each link points to
/// the source organization's main site. Before release, check every summary and replace each Url with the exact
/// page that explains it.
/// </summary>
public static class ChildRaisingInfo
{
    private const string Cfa = "https://www.cfa.go.jp/";            // こども家庭庁
    private const string Ncchd = "https://www.ncchd.go.jp/";        // 国立成育医療研究センター
    private const string Mext = "https://www.mext.go.jp/";          // 文部科学省
    private const string Nise = "https://www.nise.go.jp/";          // 国立特別支援教育総合研究所
    private const string Jibika = "https://www.jibika.or.jp/";      // 日本耳鼻咽喉科頭頸部外科学会
    private const string Jfd = "https://www.jfd.or.jp/";            // 全日本ろうあ連盟
    private const string Zennancho = "https://www.zennancho.or.jp/"; // 全日本難聴者・中途失聴者団体連合会
    private const string Nhk = "https://www.nhk.or.jp/";            // NHK

    /// <summary>難聴者子供の子育てサポート (HearingChildSupportPage)</summary>
    public static readonly IReadOnlyList<InfoLink> HearingChildSupport =
    [
        new("新生児聴覚検査", Cfa,
            "生まれてすぐの赤ちゃんのきこえを調べる検査です。早く気づくことで、早くから支援を始められます。",
            "こども家庭庁"),
        new("障害児の通所支援（児童発達支援など）", Cfa,
            "障害のある子どもが通って、発達の支援や療育を受けられるサービスです。市区町村の窓口で申し込みます。",
            "こども家庭庁"),
        new("子どもの病気と発達の専門医療", Ncchd,
            "子どもと母親の医療を専門とする国の機関です。子どもの病気や発達について、診療や情報提供を行っています。",
            "国立成育医療研究センター"),
    ];

    /// <summary>個人の口コミ・Deaf-Friendliness (ParentReviewsPage)</summary>
    public static readonly IReadOnlyList<InfoLink> ParentReviews =
    [
        new("地域のろうあ協会", Jfd,
            "各地のろうあ協会では、ろう者や家族どうしの交流や相談の場があり、身近な体験談を聞くことができます。",
            "全日本ろうあ連盟"),
        new("難聴者・中途失聴者の協会", Zennancho,
            "各地の協会で、きこえに関する体験の共有や情報交換が行われています。",
            "全日本難聴者・中途失聴者団体連合会"),
        new("聴覚障害教育の情報（保護者向け）", Nise,
            "聴覚障害のある子どもの教育について、保護者や先生に向けた情報を発信しています。",
            "国立特別支援教育総合研究所"),
    ];

    /// <summary>コミュニケーションに関する意見 (ChildCommunicationPage)</summary>
    public static readonly IReadOnlyList<InfoLink> Communication =
    [
        new("手話で育てるという選択", Jfd,
            "手話は日本語と同じく、一つの言語です。手話の普及や、手話で学べる環境づくりに取り組んでいます。",
            "全日本ろうあ連盟"),
        new("補聴器・人工内耳", Jibika,
            "きこえの検査や補聴器・人工内耳など、耳の医療について一般向けの情報を提供しています。",
            "日本耳鼻咽喉科頭頸部外科学会"),
        new("家族で手話を学ぶ", Nhk,
            "手話を学べる番組や手話ニュースを放送しています。家族で手話にふれるきっかけになります。",
            "NHK"),
    ];

    /// <summary>保育園（ほいくえん）・病院・学校 (ChildPlacesPage)</summary>
    public static readonly IReadOnlyList<InfoLink> ChildPlaces =
    [
        new("聴覚障害特別支援学校（ろう学校）", Mext,
            "聴覚障害のある子どものための学校です。幼稚部から高等部まであるところが多く、早期の教育相談も行っています。",
            "文部科学省"),
        new("特別支援教育の情報", Nise,
            "学校選びや支援の方法など、特別支援教育に関する情報を提供しています。",
            "国立特別支援教育総合研究所"),
        new("保育所での障害児の受け入れ", Cfa,
            "保育所などで障害のある子どもを受け入れる取り組みや、専門の職員が保育所を訪ねる保育所等訪問支援があります。",
            "こども家庭庁"),
    ];
}
