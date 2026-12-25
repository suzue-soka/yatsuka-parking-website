// Texts a shop can pick for the business line of its map sign card, by 業種 (owner, 2026-12-22, option A: the
// last choice of every list is 「その他」, which opens the pencil). DRAFT lists, not yet approved by the owner:
// change them here only. The card is always Japanese, so the lists are Japanese in every language.
export const OTHER_LINE = 'その他';

export const CARD_LINES = {
  retail: ['携帯電話販売', 'ドラッグストア', '100円ショップ', 'スーパーマーケット', 'コンビニエンスストア', '衣料品店', '書店', '生花店'],
  food: ['レストラン', 'カフェ・喫茶店', '居酒屋', 'ラーメン店', '寿司店', '焼肉店', 'ベーカリー'],
  medical: ['歯科医院', '診療所', '診療所（人工透析）', '接骨院', '内科', '眼科', '皮膚科', '小児科', '整形外科', '調剤薬局'],
  beauty: ['美容室', '理容室', 'ネイルサロン', 'エステサロン'],
  service: ['学習塾', 'クリーニング店', '写真館', '整体院'],
  hotel: ['ホテル', '旅館'],
  leisure: ['パチンコ・スロットホール', 'カラオケ', 'ゲームセンター', 'フィットネスジム'],
  finance: ['銀行', '信用金庫', '保険代理店', '不動産売買、賃貸情報'],
};

/** The choices for a 業種, 「その他」 last; none for the 業種 「その他」 (its line is written with the pencil). */
export const cardLines = (category) => (CARD_LINES[category] ? [...CARD_LINES[category], OTHER_LINE] : []);

// How the card names the shop's customers (owner, 2026-12-22): a choice for clinics only, fixed for the others
export const CLINIC_WHO = ['施設ご来店お客様', '施設ご来院患者様'];
// A clinic's card starts on 施設ご来院患者様 until it picks the other one (owner, 2026-12-25)
export const clinicWho = (who) => who || CLINIC_WHO[1];
