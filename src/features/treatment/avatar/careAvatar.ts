/** Local care-recipient draft choices. These IDs are not backend avatar IDs. */
export const CARE_AVATAR_IDS = ["woman", "man", "elderWoman", "elderMan", "boy", "girl", "baby", "dog", "cat", "fox", "rabbit", "bear"] as const;
export type CareAvatarId = (typeof CARE_AVATAR_IDS)[number];
export const CARE_AVATAR_LABELS: Record<CareAvatarId, string> = {
  woman: "زن", man: "مرد", elderWoman: "زن سالمند", elderMan: "مرد سالمند",
  boy: "پسربچه", girl: "دختربچه", baby: "نوزاد", dog: "سگ", cat: "گربه",
  fox: "روباه", rabbit: "خرگوش", bear: "خرس",
};
export const CARE_COLOR_IDS = ["mint", "sky", "peach", "lavender", "sand"] as const;
export type CareColorId = (typeof CARE_COLOR_IDS)[number];
export const CARE_COLOR_LABELS: Record<CareColorId, string> = {
  mint: "سبز نعنایی", sky: "آبی ملایم", peach: "هلویی ملایم", lavender: "یاسی ملایم", sand: "کرم ملایم",
};
