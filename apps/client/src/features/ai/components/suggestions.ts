/** Ideas for the composer, chosen by what the user is doing: a selection, an empty page, or a page. */
export function suggestionsFor(input: {
  hasSelection: boolean;
  pageIsEmpty: boolean;
  t: (key: string) => string;
}): string[] {
  const { t } = input;
  if (input.hasSelection) {
    return [
      t("suggestions.compact"),
      t("suggestions.translate"),
      t("suggestions.responsive"),
      t("suggestions.faq"),
    ];
  }
  if (input.pageIsEmpty) {
    return [t("suggestions.landing"), t("suggestions.pricing"), t("suggestions.contact")];
  }
  return [
    t("suggestions.pricing"),
    t("suggestions.faq"),
    t("suggestions.compact"),
    t("suggestions.responsive"),
  ];
}
