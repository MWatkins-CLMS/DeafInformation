namespace DeafInformation.Models;

/// <summary>
/// Entries for the pages behind the buttons on the 学び (KnowledgePage, titled 知りたい) page.
///
/// SAMPLE DATA: the summaries describe real laws, programs and organizations in general terms, and each link
/// points to the source organization's main site. Before release, check every summary and replace each Url with
/// the exact page that explains it.
/// </summary>
public static class LearningInfo
{
    private const string Nhk = "https://www.nhk.or.jp/";              // NHK
    private const string ComSagano = "https://www.com-sagano.com/";   // 全国手話研修センター
    private const string Shuwaken = "https://www.shuwaken.org/";      // NPO手話技能検定協会
    private const string Jfd = "https://www.jfd.or.jp/";              // 全日本ろうあ連盟
    private const string Zennancho = "https://www.zennancho.or.jp/";  // 全日本難聴者・中途失聴者団体連合会
    private const string Jibika = "https://www.jibika.or.jp/";        // 日本耳鼻咽喉科頭頸部外科学会
    private const string Audiology = "https://audiology-japan.jp/";   // 日本聴覚医学会
    private const string Rehab = "https://www.rehab.go.jp/";          // 国立障害者リハビリテーションセンター
    private const string CaoShougai = "https://www8.cao.go.jp/shougai/"; // 内閣府 障害者施策
    private const string Mext = "https://www.mext.go.jp/";            // 文部科学省
    private const string Nise = "https://www.nise.go.jp/";            // 国立特別支援教育総合研究所

    /// <summary>手話を学ぶ (SignLanguageLearningPage)</summary>
    public static readonly IReadOnlyList<InfoLink> SignLanguage =
    [
        new("NHKの手話番組", Nhk,
            "手話を学べる番組や手話ニュースで、手話のことばや表現にふれることができます。",
            "NHK"),
        new("手話の研修・試験", ComSagano,
            "手話に関する研究・研修・試験を行っている団体です。手話を深く学びたい人や通訳をめざす人向けの情報があります。",
            "全国手話研修センター"),
        new("手話技能検定", Shuwaken,
            "手話の力を級でたしかめられる検定試験です。学んだ成果を目標にするのに役立ちます。",
            "NPO手話技能検定協会"),
    ];

    /// <summary>ろう文化・歴史 (DeafCulturePage)</summary>
    public static readonly IReadOnlyList<InfoLink> DeafCulture =
    [
        new("ろう者の運動と歴史", Jfd,
            "1947年に設立された、ろう者の全国団体です。権利を守る運動や、文化・スポーツの活動に取り組んでいます。",
            "全日本ろうあ連盟"),
        new("手話の研究と新しい手話", ComSagano,
            "新しいことばに合わせた手話の研究や普及など、手話という言語を守り育てる活動を行っています。",
            "全国手話研修センター"),
        new("難聴者・中途失聴者の活動", Zennancho,
            "難聴者・中途失聴者の全国団体として、要約筆記の普及や社会への働きかけを行っています。",
            "全日本難聴者・中途失聴者団体連合会"),
    ];

    /// <summary>きこえ・難聴について (HearingLossPage)</summary>
    public static readonly IReadOnlyList<InfoLink> HearingLoss =
    [
        new("耳ときこえの病気", Jibika,
            "難聴の種類や原因、検査、治療について、一般の人向けにわかりやすく説明しています。",
            "日本耳鼻咽喉科頭頸部外科学会"),
        new("聴覚医学の情報", Audiology,
            "きこえの検査や補聴器、人工内耳など、聴覚に関する医学の専門学会です。",
            "日本聴覚医学会"),
        new("障害のある人のリハビリテーション", Rehab,
            "障害のある人のリハビリテーションや研究、専門職の養成を行う国の機関です。",
            "国立障害者リハビリテーションセンター"),
    ];

    /// <summary>権利と法律 (RightsAndLawsPage)</summary>
    public static readonly IReadOnlyList<InfoLink> RightsAndLaws =
    [
        new("障害者差別解消法と合理的配慮", CaoShougai,
            "障害を理由とする差別を禁止する法律です。2024年4月からは、事業者による合理的配慮の提供も義務になりました。",
            "内閣府"),
        new("情報アクセシビリティ・コミュニケーション施策推進法", CaoShougai,
            "障害のある人が必要な情報を得て、円滑に意思疎通できるようにするための法律です（2022年施行）。",
            "内閣府"),
        new("手話言語法・手話言語条例", Jfd,
            "手話を言語として認め、広めるための法律や、各地の自治体の手話言語条例づくりに取り組んでいます。",
            "全日本ろうあ連盟"),
    ];

    /// <summary>子育て on the 学び page (DeafChildRaisingPage): how to raise a deaf / hard-of-hearing child.</summary>
    public static readonly IReadOnlyList<InfoLink> DeafChildRaising =
    [
        new("早期発見と精密検査", Jibika,
            "新生児聴覚スクリーニングで「要再検」となったら、早めに耳鼻咽喉科で精密検査を受けることが大切です。",
            "日本耳鼻咽喉科頭頸部外科学会"),
        new("ろう学校の乳幼児教育相談", Mext,
            "多くのろう学校（聴覚障害特別支援学校）では、0歳からのきこえやことば、子育ての相談を受け付けています。",
            "文部科学省"),
        new("きこえない・きこえにくい子の教育と子育て", Nise,
            "聴覚障害のある子どもの教育や子育てについて、保護者にも役立つ情報を発信しています。",
            "国立特別支援教育総合研究所"),
    ];
}
