// First guess for a bank line's category, when you haven't chosen one for that shop before.
// Each group: words in the bank text -> words in your category names.
const GUESSES: { bank: RegExp; category: RegExp; income?: boolean }[] = [
  { bank: /albert heijn|\bah\b|jumbo|\blidl\b|\baldi\b|\bplus\b|\bdirk\b|\bcoop\b|\bspar\b|ekoplaza|picnic/, category: /grocer|boodschap/ },
  { bank: /thuisbezorgd|uber ?eats|mcdonald|burger king|kfc|domino|starbucks|restaurant|cafe|café|eetcaf|snackbar|subway|new york pizza/, category: /eat|restaurant|uit eten|horeca/ },
  { bank: /\bns\b|ns groep|shell|\bbp\b|esso|tango|tinq|total ?energies|q-park|parkeer|ov-chip|translink|arriva|keolis|connexxion|\bgvb\b|\bret\b/, category: /transport|fuel|auto|reis/ },
  { bank: /vattenfall|eneco|essent|greenchoice|budget ?energie|vitens|waterbedrijf|\bwmd\b|energiedirect|frank energie/, category: /energy|energie|water/ },
  { bank: /verzeker|zilveren kruis|\bcz\b|menzis|\bvgz\b|centraal beheer|ohra|fbto|interpolis|\banwb\b|\bunive\b|nationale-nederlanden/, category: /insur|verzeker|zorg/ },
  { bank: /\bkpn\b|vodafone|t-mobile|odido|ziggo|simyo|\bben\b|lebara|youfone|delta fiber/, category: /phone|internet|telefoon/ },
  { bank: /netflix|spotify|disney|videoland|apple\.com|itunes|google|youtube|amazon prime|\bhbo\b|max\.com|chatgpt|anthropic|adobe/, category: /subscr|abonnement/ },
  { bank: /basic-?fit|anytime fitness|sportschool|fitness|apotheek|tandarts|fysio|huisarts|decathlon/, category: /sport|health|gezond/ },
  { bank: /zara|h&m|primark|zalando|nike|adidas|wehkamp|we fashion|only|jack ?& ?jones|c&a/, category: /cloth|kled/ },
  { bank: /topstep|lucid|tradingview|rithmic|ninjatrader|apex trader|tradovate|cme group|myfundedfutures/, category: /trading/ },
  { bank: /huur|woonstichting|vesteda|hypotheek|woningcorporatie|wonen/, category: /rent|housing|huur|wonen|hypotheek/ },
  { bank: /salaris|salary|loon|werkgever/, category: /salary|salaris|loon|wage/, income: true },
];

export function guessCategory(text: string, amount: number, categories: { id: string; name: string; kind: string }[]): string | null {
  const t = text.toLowerCase();
  const kind = amount < 0 ? "expense" : "income";
  const own = categories.filter((c) => c.kind === kind);
  for (const g of GUESSES) {
    if (!!g.income !== (kind === "income") || !g.bank.test(t)) continue;
    const cat = own.find((c) => g.category.test(c.name.toLowerCase()));
    if (cat) return cat.id;
  }
  if (kind === "expense") return own.find((c) => /^(other|overig)/i.test(c.name))?.id ?? null;
  return null;
}
